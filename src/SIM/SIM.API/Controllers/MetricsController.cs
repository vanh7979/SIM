using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SIM.API.Filters;
using SIM.Application.UseCases.Prometheus.Queries.GetServerMetrics;
using SIM.Application.UseCases.Prometheus.Queries.GetServerStatus;
using SIM.Application.UseCases.Prometheus.Queries.GetGpuPrometheus;
using SIM.Application.UseCases.Prometheus.Queries.GetContainerPrometheusRange;
using SIM.Application.UseCases.Prometheus.Queries.GetGpuPrometheusRange;

namespace SIM.API.Controllers;

[Route("metrics")]
[ApiController]
[Authorize]
public class MetricsController : ControllerBase
{
    private readonly ISender _sender;

    public MetricsController(ISender sender)
    {
        _sender = sender;
    }

    [HttpGet("status")]
    public async Task<IActionResult> GetStatus(CancellationToken ct)
    {
        var result = await _sender.Send(new GetServersStatusQuery(), ct);
        return Ok(result);
    }

    [HttpGet("{serverId:guid}")]
    [RequireServerAccess]
    public async Task<IActionResult> GetServerMetrics(Guid serverId, CancellationToken ct)
    {
        var result = await _sender.Send(new GetServerMetricsQuery(serverId), ct);
        return Ok(result);
    }

    [HttpGet("gpu/{serverId:guid}")]
    [RequireServerAccess]
    public async Task<IActionResult> GetGpuPrometheus(Guid serverId, CancellationToken ct)
    {
        var result = await _sender.Send(new GetGpuPrometheusQuery { ServerId = serverId }, ct);
        return Ok(result);
    }

    [HttpGet("gpu/{serverId:guid}/range")]
    [RequireServerAccess]
    public async Task<IActionResult> GetGpuPrometheusRange(Guid serverId, [FromQuery] string range = "1h", CancellationToken ct = default)
    {
        var result = await _sender.Send(new GetGpuPrometheusRangeQuery { ServerId = serverId, Range = range }, ct);
        return Ok(result);
    }

    [HttpGet("container/{serverId:guid}/range")]
    [RequireServerAccess]
    public async Task<IActionResult> GetContainerPrometheusRange(
        Guid serverId,
        [FromQuery] string containerName,
        [FromQuery] string range = "1h",
        CancellationToken ct = default)
    {
        var result = await _sender.Send(new GetContainerPrometheusRangeQuery
        {
            ServerId      = serverId,
            ContainerName = containerName,
            Range         = range,
        }, ct);
        return Ok(result);
    }
}
