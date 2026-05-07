using Common.Application.Interfaces;
using Common.Infrastructure.Services;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Prometheus.Queries.GetGpuPrometheus;

public class GetGpuPrometheusHandler : IRequestHandler<GetGpuPrometheusQuery, GpuPrometheusResponse>
{
    private readonly IReadRepository<Server> _serverRepo;
    private readonly PrometheusService _prometheus;

    public GetGpuPrometheusHandler(IReadRepository<Server> serverRepo, PrometheusService prometheus)
    {
        _serverRepo = serverRepo;
        _prometheus = prometheus;
    }

    public async Task<GpuPrometheusResponse> Handle(GetGpuPrometheusQuery request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.InternalIp, s.AgentPort })
            .FirstOrDefaultAsync(ct);

        if (server == null || string.IsNullOrWhiteSpace(server.InternalIp))
            throw new NotFoundException(nameof(Server), request.ServerId);

        var agentInstance = $"{server.InternalIp}:{server.AgentPort}";

        var gpuMetricsTask = _prometheus.GetGpuMetricsAsync(agentInstance);
        var containerMetricsTask = _prometheus.GetGpuContainerMetricsAsync(agentInstance);

        await Task.WhenAll(gpuMetricsTask, containerMetricsTask);

        return new GpuPrometheusResponse
        {
            GpuCards = gpuMetricsTask.Result.Select(g => new GpuCardPrometheusDto
            {
                GpuIndex = g.GpuIndex,
                GpuName = g.GpuName,
                UtilizationPercent = g.UtilizationPercent,
                MemoryTotalMb = g.MemoryTotalMb,
                MemoryUsedMb = g.MemoryUsedMb,
                TemperatureCelsius = g.TemperatureCelsius,
                PowerDrawWatts = g.PowerDrawWatts,
                PowerLimitWatts = g.PowerLimitWatts,
                FanSpeedPercent = g.FanSpeedPercent,
            }).ToList(),
            ContainerUsage = containerMetricsTask.Result.Select(c => new GpuContainerRealtimePrometheusDto
            {
                ContainerName = c.ContainerName,
                GpuMemoryUsedMb = c.GpuMemoryUsedMb,
            }).ToList(),
        };
    }
}
