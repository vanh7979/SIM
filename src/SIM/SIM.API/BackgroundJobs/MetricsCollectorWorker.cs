using Common.Application.Interfaces;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Infrastructure.Persistence.DbContext;

namespace SIM.API.BackgroundJobs;

public class MetricsCollectorWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<MetricsCollectorWorker> _logger;
    private static readonly TimeSpan CollectInterval = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan RetentionPeriod = TimeSpan.FromDays(14);
    private int _tickCount;

    public MetricsCollectorWorker(
        IServiceScopeFactory scopeFactory,
        ILogger<MetricsCollectorWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("MetricsCollectorWorker started — collecting every {Interval}m, retention {Days}d",
            CollectInterval.TotalMinutes, RetentionPeriod.TotalDays);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await CollectAsync(stoppingToken);

                _tickCount++;
                if (_tickCount % 12 == 0) // every hour (12 × 5min)
                    await PurgeOldDataAsync(stoppingToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "MetricsCollectorWorker error");
            }

            await Task.Delay(CollectInterval, stoppingToken);
        }
    }

    private async Task CollectAsync(CancellationToken ct)
    {
        using var scope = _scopeFactory.CreateScope();
        var serverRepo = scope.ServiceProvider.GetRequiredService<IServerRepository>();
        var agentClient = scope.ServiceProvider.GetRequiredService<IContainerAgentClient>();
        var db = scope.ServiceProvider.GetRequiredService<SimDbContext>();

        var servers = await serverRepo.GetActiveAsync(ct);
        var timestamp = DateTimeOffset.UtcNow;
        var totalInserted = 0;

        var tasks = servers.Select(async server =>
        {
            try
            {
                var containers = await agentClient.GetContainersWithStatsAsync(server.AgentUrl, ct);
                var running = containers
                    .Where(c => c.Status.Contains("running", StringComparison.OrdinalIgnoreCase))
                    .ToList();

                var metrics = running
                    .Where(c => c.CpuPercent.HasValue || c.MemoryPercent.HasValue)
                    .Select(c => new ContainerMetric
                    {
                        ServerId = server.Id,
                        ContainerId = c.Id.Length > 12 ? c.Id[..12] : c.Id,
                        ContainerName = c.Name.TrimStart('/'),
                        CpuPercent = c.CpuPercent ?? 0,
                        MemoryPercent = c.MemoryPercent ?? 0,
                        MemoryUsedMb = c.MemoryUsedMb ?? 0,
                        Timestamp = timestamp,
                    })
                    .ToList();

                return metrics;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to collect metrics from {Server}", server.Name);
                return new List<ContainerMetric>();
            }
        });

        var results = await Task.WhenAll(tasks);
        var allMetrics = results.SelectMany(m => m).ToList();

        if (allMetrics.Count > 0)
        {
            db.ContainerMetrics.AddRange(allMetrics);
            await db.SaveChangesAsync(ct);
            totalInserted = allMetrics.Count;
        }

        _logger.LogInformation("MetricsCollector: saved {Count} metrics from {Servers} servers",
            totalInserted, servers.Count);
    }

    private async Task PurgeOldDataAsync(CancellationToken ct)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SimDbContext>();

        var cutoff = DateTimeOffset.UtcNow - RetentionPeriod;
        var deleted = await db.ContainerMetrics
            .Where(m => m.Timestamp < cutoff)
            .ExecuteDeleteAsync(ct);

        if (deleted > 0)
            _logger.LogInformation("MetricsCollector: purged {Count} rows older than {Days}d", deleted, RetentionPeriod.TotalDays);
    }
}
