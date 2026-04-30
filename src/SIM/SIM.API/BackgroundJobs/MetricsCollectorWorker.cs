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
                var (containerGpuMap, hostGpuMap) = ParseGpuContainerMemory(await metricsTask);

                var running = containers
                    .Where(c => c.Status.Contains("running", StringComparison.OrdinalIgnoreCase))
                    .ToList();

                var matchedIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                var containerMetrics = running
                    .Where(c => c.CpuPercent.HasValue || c.MemoryPercent.HasValue)
                    .Select(c =>
                    {
                        var name = c.Name.TrimStart('/');
                        var shortId = c.Id.Length > 12 ? c.Id[..12] : c.Id;
                        matchedIds.Add(shortId);
                        containerGpuMap.TryGetValue(shortId, out var gpuMem);
                        return new ContainerMetric
                        {
                            ServerId = server.Id,
                            ContainerId = shortId,
                            ContainerName = name,
                            CpuPercent = c.CpuPercent ?? 0,
                            MemoryPercent = c.MemoryPercent ?? 0,
                            MemoryUsedMb = c.MemoryUsedMb ?? 0,
                            GpuMemoryUsedMb = gpuMem,
                            Timestamp = timestamp,
                        };
                    })
                    .ToList();

                // Host (non-container) GPU processes
                var hostMetrics = hostGpuMap
                    .Where(kv => kv.Value > 0)
                    .Select(kv => new ContainerMetric
                    {
                        ServerId = server.Id,
                        ContainerId = "host",
                        ContainerName = kv.Key,
                        CpuPercent = 0,
                        MemoryPercent = 0,
                        MemoryUsedMb = 0,
                        GpuMemoryUsedMb = kv.Value,
                        Timestamp = timestamp,
                    });

                return containerMetrics.Concat(hostMetrics).ToList();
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

    internal static (Dictionary<string, double> byContainerId, Dictionary<string, double> byHostName)
        ParseGpuContainerMemory(string metricsText)
    {
        var byId   = new Dictionary<string, double>(StringComparer.OrdinalIgnoreCase);
        var byHost = new Dictionary<string, double>(StringComparer.OrdinalIgnoreCase);

        foreach (var line in metricsText.Split('\n'))
        {
            if (!line.StartsWith("agent_gpu_container_memory_used_mb{")) continue;

            var braceEnd = line.IndexOf('}');
            if (braceEnd < 0) continue;

            var labelStr = line["agent_gpu_container_memory_used_mb{".Length..braceEnd];
            string? containerId = null;
            string? containerName = null;

            foreach (var pair in labelStr.Split(','))
            {
                var eqIdx = pair.IndexOf('=');
                if (eqIdx <= 0) continue;
                var k = pair[..eqIdx];
                var v = pair[(eqIdx + 1)..].Trim('"');
                if (k == "container_id")   containerId   = v;
                else if (k == "container_name") containerName = v;
            }

            var valueStr = line[(braceEnd + 1)..].Trim();
            if (!double.TryParse(valueStr, NumberStyles.Float, CultureInfo.InvariantCulture, out var value)) continue;

            if (string.IsNullOrEmpty(containerId)) continue;

            if (containerId == "host")
                byHost[$"host:{containerName ?? "unknown"}"] = value;
            else
                byId[containerId] = value;
        }

        return (byId, byHost);
    }
}