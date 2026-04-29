using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SIM.Application.UseCases.Reports.Queries.GetContainerReport;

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
}
