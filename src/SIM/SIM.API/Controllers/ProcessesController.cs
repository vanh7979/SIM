using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SIM.Application.UseCases.ManagementAgentClient.Queries.GetServerProcesses;

namespace SIM.API.Controllers;

[Route("processes")]
[ApiController]
[Authorize]
public class ProcessesController : ControllerBase
{
    private readonly ISender _sender;

    public ProcessesController(ISender sender)
    {
        _sender = sender;
    }

    [HttpGet]
    public async Task<IActionResult> GetProcesses([FromQuery] Guid serverId, CancellationToken ct)
    {
        var result = await _sender.Send(new GetServerProcessesQuery(serverId), ct);
        return Ok(result);
    }
}
