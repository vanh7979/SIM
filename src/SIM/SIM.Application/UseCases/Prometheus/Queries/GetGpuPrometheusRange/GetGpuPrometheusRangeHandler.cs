using Common.Application.Interfaces;
using Common.Infrastructure.Services;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Prometheus.Queries.GetGpuPrometheusRange;

public class GetGpuPrometheusRangeHandler : IRequestHandler<GetGpuPrometheusRangeQuery, GpuPrometheusRangeResponse>
{
    private readonly IReadRepository<Server> _serverRepo;
    private readonly PrometheusService _prometheus;

    public GetGpuPrometheusRangeHandler(IReadRepository<Server> serverRepo, PrometheusService prometheus)
    {
        _serverRepo = serverRepo;
        _prometheus = prometheus;
    }

    public async Task<GpuPrometheusRangeResponse> Handle(GetGpuPrometheusRangeQuery request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.InternalIp, s.AgentPort })
            .FirstOrDefaultAsync(ct);

        if (server == null || string.IsNullOrWhiteSpace(server.InternalIp))
            throw new NotFoundException(nameof(Server), request.ServerId);

        var agentInstance = $"{server.InternalIp}:{server.AgentPort}";
        var end   = DateTimeOffset.UtcNow;
        var start = end - ParseDuration(request.Range);
        var step  = ResolveStep(request.Range);

        var gpuMetricsTask = _prometheus.GetGpuMetricsRangeAsync(agentInstance, start, end, step);
        var containerMetricsTask = _prometheus.GetGpuContainerMetricsRangeAsync(agentInstance, start, end, step);

        await Task.WhenAll(gpuMetricsTask, containerMetricsTask);

        return new GpuPrometheusRangeResponse
        {
            GpuCards = gpuMetricsTask.Result.Select(g => new GpuCardRangeDto
            {
                GpuIndex          = g.GpuIndex,
                GpuName           = g.GpuName,
                Utilization        = g.Utilization.Select(Map).ToList(),
                MemoryUsedMb       = g.MemoryUsedMb.Select(Map).ToList(),
                TemperatureCelsius = g.TemperatureCelsius.Select(Map).ToList(),
                PowerDrawWatts     = g.PowerDrawWatts.Select(Map).ToList(),
            }).ToList(),
            ContainerUsage = containerMetricsTask.Result.Select(c => new GpuContainerRangeDto
            {
                ContainerName = c.ContainerName,
                MemoryUsedMb  = c.MemoryUsedMb.Select(Map).ToList(),
            }).ToList(),
        };
    }

    private static GpuTimeSeriesPointDto Map(GpuTimeSeriesPoint p) =>
        new() { Timestamp = p.Timestamp, Value = p.Value };

    private static TimeSpan ParseDuration(string range) => range switch
    {
        "15m" => TimeSpan.FromMinutes(15),
        "1h"  => TimeSpan.FromHours(1),
        "6h"  => TimeSpan.FromHours(6),
        "24h" => TimeSpan.FromHours(24),
        "7d"  => TimeSpan.FromDays(7),
        "14d" => TimeSpan.FromDays(14),
        _     => TimeSpan.FromHours(1),
    };

    private static string ResolveStep(string range) => range switch
    {
        "15m" => "15s",
        "1h"  => "15s",
        "6h"  => "1m",
        "24h" => "5m",
        "7d"  => "30m",
        "14d" => "1h",
        _     => "1m",
    };
}
