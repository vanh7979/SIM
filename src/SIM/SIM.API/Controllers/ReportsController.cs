using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SIM.Application.UseCases.Reports.Queries.GetContainerReport;
using SIM.Application.UseCases.Reports.Queries.GetGpuAvailability;
using SIM.Application.UseCases.Reports.Queries.GetGpuDailyReport;
using SIM.Application.UseCases.Reports.Queries.GetGpuRealtime;
using SIM.Application.UseCases.Reports.Queries.GetGpuReport;

namespace SIM.API.Controllers;

[Route("reports")]
[ApiController]
[Authorize]
public class ReportsController : ControllerBase
{
    private readonly ISender _sender;

    public ReportsController(ISender sender) => _sender = sender;

    [HttpGet("container-usage")]
    public async Task<IActionResult> GetContainerUsage(
        [FromQuery] Guid? serverId,
        [FromQuery] string range = "24h",
        [FromQuery] string sort = "cpu",
        [FromQuery] int top = 20,
        [FromQuery] string? containerName = null,
        CancellationToken ct = default)
    {
        var result = await _sender.Send(new GetContainerReportQuery
        {
            ServerId = serverId,
            Range = range,
            Sort = sort,
            Top = top,
            ContainerName = containerName,
        }, ct);

        return Ok(result);
    }

    [HttpGet("gpu-usage")]
    public async Task<IActionResult> GetGpuUsage(
        [FromQuery] Guid serverId,
        [FromQuery] string range = "24h",
        CancellationToken ct = default)
    {
        return Ok(await _sender.Send(new GetGpuReportQuery
        {
            ServerId = serverId,
            Range = range,
        }, ct));
    }

    [HttpGet("gpu-realtime/{serverId:guid}")]
    public async Task<IActionResult> GetGpuRealtime(Guid serverId, CancellationToken ct)
    {
        return Ok(await _sender.Send(new GetGpuRealtimeQuery { ServerId = serverId }, ct));
    }

    [HttpGet("gpu-daily")]
    public async Task<IActionResult> GetGpuDaily(
        [FromQuery] Guid serverId,
        [FromQuery] string range = "24h",
        CancellationToken ct = default)
    {
        return Ok(await _sender.Send(new GetGpuDailyReportQuery { ServerId = serverId, Range = range }, ct));
    }

    [HttpGet("gpu-availability/{serverId:guid}")]
    public async Task<IActionResult> GetGpuAvailability(Guid serverId, CancellationToken ct)
    {
        return Ok(await _sender.Send(new GetGpuAvailabilityQuery { ServerId = serverId }, ct));
    }
}
