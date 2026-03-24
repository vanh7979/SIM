using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SIM.Application.UseCases.Prometheus.Queries.GetServerStatus;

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
}
