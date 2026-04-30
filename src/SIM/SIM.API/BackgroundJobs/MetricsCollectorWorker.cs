using System.Globalization;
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
                if (_tickCount % 12 == 0)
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

        var tasks = servers.Select(async server =>
        {
            try
            {
                var containersTask = agentClient.GetContainersWithStatsAsync(server.AgentUrl, ct);
                var metricsTask = agentClient.GetMetricsTextAsync(server.AgentUrl, ct);

                var containers = await containersTask;
                var gpuMap = ParseGpuContainerMemory(await metricsTask);

                var running = containers
                    .Where(c => c.Status.Contains("running", StringComparison.OrdinalIgnoreCase))
                    .ToList();

                return running
                    .Where(c => c.CpuPercent.HasValue || c.MemoryPercent.HasValue)
                    .Select(c =>
                    {
                        var name = c.Name.TrimStart('/');
                        var shortId = c.Id.Length > 12 ? c.Id[..12] : c.Id;
                        gpuMap.TryGetValue(shortId, out var gpuMem);
                        return new ContainerMetric
                        {
                            ServerId = server.Id,
                            ContainerId = c.Id.Length > 12 ? c.Id[..12] : c.Id,
                            ContainerName = name,
                            CpuPercent = c.CpuPercent ?? 0,
                            MemoryPercent = c.MemoryPercent ?? 0,
                            MemoryUsedMb = c.MemoryUsedMb ?? 0,
                            GpuMemoryUsedMb = gpuMem,
                            Timestamp = timestamp,
                        };
                    })
                    .ToList();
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
        }

        _logger.LogInformation("MetricsCollector: saved {Count} metrics from {Servers} servers",
            allMetrics.Count, servers.Count);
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

    internal static Dictionary<string, double> ParseGpuContainerMemory(string metricsText)
    {
        var result = new Dictionary<string, double>(StringComparer.OrdinalIgnoreCase);

        foreach (var line in metricsText.Split('\n'))
        {
            if (!line.StartsWith("agent_gpu_container_memory_used_mb{"))
                continue;

            var braceEnd = line.IndexOf('}');
            if (braceEnd < 0) continue;

            var labelStr = line["agent_gpu_container_memory_used_mb{".Length..braceEnd];
            string? containerName = null;
            double value = 0;

            foreach (var pair in labelStr.Split(','))
            {
                var eqIdx = pair.IndexOf('=');
                if (eqIdx <= 0) continue;
                var key = pair[..eqIdx];
                var val = pair[(eqIdx + 1)..].Trim('"');
                if (key == "container_id") containerName = val;
            }

            var valueStr = line[(braceEnd + 1)..].Trim();
            double.TryParse(valueStr, NumberStyles.Float, CultureInfo.InvariantCulture, out value);

            if (!string.IsNullOrEmpty(containerName))
                result[containerName] = value;
        }

        return result;
    }
}