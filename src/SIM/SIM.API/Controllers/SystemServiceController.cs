using MediatR;
using Microsoft.AspNetCore.Mvc;
using SIM.Application.UseCases.SystemServices.Commands.RestartSystemService;
using SIM.Application.UseCases.SystemServices.Commands.StartSystemServices;
using SIM.Application.UseCases.SystemServices.Commands.StopSystemService;
using SIM.Application.UseCases.SystemServices.Queries.GetSystemServiceLogs;
using SIM.Application.UseCases.SystemServices.Queries.GetSystemServices;

namespace SIM.API.Controllers;

[ApiController]
[Route("api/services")] 
public class SystemServiceController : ControllerBase
{
    private readonly ISender _sender;

    public SystemServiceController(ISender sender)
    {
        _sender = sender;
    }

    [HttpGet("{serverId}/services")]
    public async Task<IActionResult> GetSystemServices(
        [FromRoute] Guid serverId, 
        CancellationToken ct)
    {
        var result = await _sender.Send(new GetSystemServicesQuery(serverId), ct);
        return Ok(result);
    }

    [HttpGet("{serverId}/services/{serviceName}/logs")]
    public async Task<IActionResult> GetSystemServiceLogs(
        [FromRoute] Guid serverId, 
        [FromRoute] string serviceName, 
        [FromQuery] int tail = 50, 
        CancellationToken ct = default)
    {
        var logs = await _sender.Send(new GetSystemServiceLogsQuery(serverId, serviceName, tail), ct);
        return Content(logs, "text/plain"); 
    }

    [HttpPost("{serverId}/services/{serviceName}/start")]
    public async Task<IActionResult> StartService(
        Guid serverId,
        string serviceName,
        CancellationToken ct)
    {
        var result = await _sender.Send(
            new StartSystemServiceCommand(serverId, serviceName), ct);

        return result
            ? Ok(new { message = $"Service '{serviceName}' started successfully" })
            : BadRequest($"Failed to start service '{serviceName}'");
    }
    
    [HttpPost("{serverId}/services/{serviceName}/stop")]
    public async Task<IActionResult> StopService(
        Guid serverId,
        string serviceName,
        CancellationToken ct)
    {
        var result = await _sender.Send(
            new StopSystemServiceCommand(serverId, serviceName), ct);

        return result
            ? Ok(new { message = $"Service '{serviceName}' stopped successfully" })
            : BadRequest($"Failed to stop service '{serviceName}'");
    }
    
    [HttpPost("{serverId}/services/{serviceName}/restart")]
    public async Task<IActionResult> RestartService(
        Guid serverId,
        string serviceName,
        CancellationToken ct)
    {
        var result = await _sender.Send(
            new RestartSystemServiceCommand(serverId, serviceName), ct);

        return result
            ? Ok(new { message = $"Service '{serviceName}' restarted successfully" })
            : BadRequest($"Failed to restart service '{serviceName}'");
    }
}