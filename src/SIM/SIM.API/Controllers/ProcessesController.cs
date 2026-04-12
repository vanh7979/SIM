using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SIM.API.Filters;
using SIM.API.Requests;
using SIM.Application.UseCases.ManagementAgentClient.Commands.KillProcess;
using SIM.Application.UseCases.ManagementAgentClient.Queries.GetServerProcesses;

namespace SIM.API.Controllers;

[Route("processes")]
[ApiController]
[Authorize]
[RequireServerAccess]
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

    [HttpPost("kill")]
    public async Task<IActionResult> KillProcess(
        [FromBody] KillProcessRequest body,
        CancellationToken ct)
    {
        await _sender.Send(new KillProcessCommand
        {
            ServerId = body.ServerId,
            Pid      = body.Pid,
        }, ct);

        return Ok(new { message = $"Kill signal sent to PID {body.Pid}." });
    }
}
