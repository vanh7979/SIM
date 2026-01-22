using MediatR;
using Microsoft.AspNetCore.Mvc;
using SIM.Application.UseCases.Prometheus.Queries.GetServerStatus;

namespace SIM.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class PrometheusController : ControllerBase
{
    private readonly ISender _sender;

    public PrometheusController(ISender sender)
    {
        _sender = sender;
    }
    
    [HttpGet("status")]
    public async Task<ActionResult<List<GetServersStatusResponse>>> GetStatus(CancellationToken ct)
    {
        var result = await _sender.Send(new GetServersStatusQuery(), ct);
        
        if (result.Count == 0)
            return Ok(new List<GetServersStatusResponse>());

        return Ok(result);
    }
}