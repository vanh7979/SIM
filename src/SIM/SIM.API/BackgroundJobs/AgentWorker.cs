using Common.Application.DTOs.Docker;
using Common.Application.Interfaces;
using SIM.Application.Constants;
using SIM.Application.Interfaces;
using SIM.Application.Models;
using SIM.Domain.Entities;

namespace SIM.API.BackgroundJobs;

public sealed class AgentWorker : BackgroundService
{
    private readonly IRedeployJobQueue    _queue;
    private readonly IJobStore            _store;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<AgentWorker> _logger;

    public AgentWorker(
        IRedeployJobQueue    queue,
        IJobStore            store,
        IServiceScopeFactory scopeFactory,
        ILogger<AgentWorker> logger)
    {
        _queue        = queue;
        _store        = store;
        _scopeFactory = scopeFactory;
        _logger       = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        await foreach (var job in _queue.ConsumeAsync(ct))
        {
            await ProcessJobAsync(job, ct);
        }
    }

    private async Task ProcessJobAsync(AgentJob job, CancellationToken ct)
    {
        _store.Set(job.JobId, new JobResult("running", null, null));

        using var scope       = _scopeFactory.CreateScope();
        var       agentClient = scope.ServiceProvider.GetRequiredService<IContainerAgentClient>();

        string?                  errorMessage     = null;
        AgentContainerStatusDto? containerStatus  = null;

        try
        {
            var start = await agentClient.StartRedeployAsync(
                job.AgentUrl, job.ContainerName, job.ImageName, ct);

            containerStatus = await TrackJobAsync(
                agentClient, start.JobId, job.AgentUrl, job.ContainerName, ct);
        }
        catch (OperationCanceledException)
        {
            _store.Set(job.JobId, new JobResult("failed", null, "Server shutting down."));
            throw;
        }
        catch (Exception ex)
        {
            errorMessage = ex.Message;
            _logger.LogError(ex,
                "Redeploy job {JobId} failed for container '{Container}'",
                job.JobId, job.ContainerName);
        }

        var success = errorMessage is null;
        await TryWriteRecordsAsync(scope.ServiceProvider, job, success, ct);

        _store.Set(job.JobId, new JobResult(
            success ? "done"   : "failed",
            success ? containerStatus : null,
            errorMessage));
    }

    private async Task<AgentContainerStatusDto> TrackJobAsync(
        IContainerAgentClient agentClient,
        string                agentJobId,
        string                agentUrl,
        string                containerName,
        CancellationToken     ct)
    {
        var start   = DateTime.UtcNow;
        var timeout = TimeSpan.FromSeconds(180);

        while (DateTime.UtcNow - start < timeout)
        {
            var jobStatus = await agentClient.GetAgentJobAsync(agentUrl, agentJobId, ct);

            if (jobStatus.Status == "failed")
                throw new Exception(jobStatus.Error ?? "Agent job failed.");

            if (jobStatus.Status == "done")
            {
                var containerStatus = await agentClient.GetContainerStatusAsync(agentUrl, containerName, ct);

                if (containerStatus.Status == "running")
                    return containerStatus;

                if (containerStatus.Status == "exited")
                    throw new Exception(
                        $"Container '{containerName}' exited after redeploy (exit code {containerStatus.ExitCode}).");

                // not_found or restarting: container is mid-transition, keep polling
            }

            await Task.Delay(AdaptiveDelay(DateTime.UtcNow - start), ct);
        }

        throw new TimeoutException("Redeploy timed out after 180s.");
    }

    private static TimeSpan AdaptiveDelay(TimeSpan elapsed) => elapsed.TotalSeconds switch
    {
        < 10 => TimeSpan.FromSeconds(1),
        < 60 => TimeSpan.FromSeconds(2),
        _    => TimeSpan.FromSeconds(5),
    };

    private async Task TryWriteRecordsAsync(
        IServiceProvider  sp,
        AgentJob          job,
        bool              success,
        CancellationToken ct)
    {
        try
        {
            var historyRepo = sp.GetRequiredService<IWriteRepository<DeployHistory>>();
            await historyRepo.AddAsync(new DeployHistory
            {
                ServerId   = job.ServerId,
                FilePath   = $"container:{job.ContainerName}",
                ImageName  = job.ImageName,
                ExecutedBy = job.ExecutedBy,
                Success    = success,
                ExitCode   = success ? 0 : 1,
            }, ct);
            await historyRepo.SaveChangesAsync(ct);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to write DeployHistory for job {JobId}", job.JobId);
        }

        try
        {
            var audit = sp.GetRequiredService<IAuditLogService>();
            await audit.LogAsync(
                action:     AuditActions.ContainerRedeploy,
                category:   AuditCategories.Docker,
                username:   job.ExecutedBy,
                userId:     job.ExecutedByUserId,
                serverId:   job.ServerId,
                serverName: job.ServerName,
                resource:   $"container:{job.ContainerName}",
                metadata:   new { containerName = job.ContainerName, imageName = job.ImageName },
                status:     success ? "success" : "failed",
                ct:         ct);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to write AuditLog for job {JobId}", job.JobId);
        }
    }
}
