using Common.Application.Interfaces;
using Common.Infrastructure.Services;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.UseCases.Prometheus.Queries.GetGpuPrometheusRange;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Prometheus.Queries.GetContainerPrometheusRange;

public class GetContainerPrometheusRangeHandler
    : IRequestHandler<GetContainerPrometheusRangeQuery, ContainerPrometheusRangeResponse>
{
    private readonly IReadRepository<Server> _serverRepo;
    private readonly PrometheusService _prometheus;

    public GetContainerPrometheusRangeHandler(IReadRepository<Server> serverRepo, PrometheusService prometheus)
    {
        _serverRepo = serverRepo;
        _prometheus = prometheus;
    }

    public async Task<ContainerPrometheusRangeResponse> Handle(
        GetContainerPrometheusRangeQuery request, CancellationToken ct)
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

        var metrics = await _prometheus.GetContainerMetricsRangeAsync(
            agentInstance, request.ContainerName, start, end, step);

        return new ContainerPrometheusRangeResponse
        {
            CpuPercent    = metrics.CpuPercent.Select(Map).ToList(),
            MemoryPercent = metrics.MemoryPercent.Select(Map).ToList(),
            MemoryUsedMb  = metrics.MemoryUsedMb.Select(Map).ToList(),
        };
    }

    private static GpuTimeSeriesPointDto Map(GpuTimeSeriesPoint p) =>
        new() { Timestamp = p.Timestamp, Value = p.Value };

    private static TimeSpan ParseDuration(string range) => range switch
    {
        "5m"  => TimeSpan.FromMinutes(5),
        "15m" => TimeSpan.FromMinutes(15),
        "30m" => TimeSpan.FromMinutes(30),
        "1h"  => TimeSpan.FromHours(1),
        "6h"  => TimeSpan.FromHours(6),
        "24h" => TimeSpan.FromHours(24),
        "7d"  => TimeSpan.FromDays(7),
        "14d" => TimeSpan.FromDays(14),
        _     => TimeSpan.FromHours(1),
    };

    private static string ResolveStep(string range) => range switch
    {
        "5m"  => "15s",
        "15m" => "15s",
        "30m" => "15s",
        "1h"  => "15s",
        "6h"  => "1m",
        "24h" => "5m",
        "7d"  => "30m",
        "14d" => "1h",
        _     => "1m",
    };
}
