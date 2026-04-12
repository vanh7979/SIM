using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SIM.API.Filters;
using SIM.Application.UseCases.SystemServices.Commands.RestartSystemService;
using SIM.Application.UseCases.SystemServices.Commands.StartSystemServices;
using SIM.Application.UseCases.SystemServices.Commands.StopSystemService;
using SIM.Application.UseCases.SystemServices.Queries.GetSystemServiceLogs;
using SIM.Application.UseCases.SystemServices.Queries.GetSystemServices;

namespace SIM.API.Controllers;

[Route("services")]
[ApiController]
[Authorize]
[RequireServerAccess]
public class ServicesController : ControllerBase
{
    private readonly ISender _sender;

    public ServicesController(ISender sender)
    {
        _sender = sender;
    }

    [HttpGet]
    public async Task<IActionResult> GetServices([FromQuery] Guid serverId, CancellationToken ct)
    {
        var result = await _sender.Send(new GetSystemServicesQuery { ServerId = serverId }, ct);
        return Ok(result);
    }

    [HttpGet("logs")]
    public async Task<IActionResult> GetLogs(
        [FromQuery] Guid serverId,
        [FromQuery] string serviceName,
        [FromQuery] int tail = 50,
        CancellationToken ct = default)
    {
        var logs = await _sender.Send(new GetSystemServiceLogsQuery
        {
            ServerId    = serverId,
            ServiceName = serviceName,
            Tail        = tail
        }, ct);

        return Content(logs, "text/plain");
    }

    [HttpPost("start")]
    public async Task<IActionResult> Start([FromBody] StartSystemServiceCommand command, CancellationToken ct)
    {
        var result = await _sender.Send(command, ct);
        return result
            ? Ok(new { message = $"Service '{command.ServiceName}' started." })
            : BadRequest($"Failed to start service '{command.ServiceName}'.");
    }

    [HttpPost("stop")]
    public async Task<IActionResult> Stop([FromBody] StopSystemServiceCommand command, CancellationToken ct)
    {
        var result = await _sender.Send(command, ct);
        return result
            ? Ok(new { message = $"Service '{command.ServiceName}' stopped." })
            : BadRequest($"Failed to stop service '{command.ServiceName}'.");
    }

    [HttpPost("restart")]
    public async Task<IActionResult> Restart([FromBody] RestartSystemServiceCommand command, CancellationToken ct)
    {
        var result = await _sender.Send(command, ct);
        return result
            ? Ok(new { message = $"Service '{command.ServiceName}' restarted." })
            : BadRequest($"Failed to restart service '{command.ServiceName}'.");
    }
}
