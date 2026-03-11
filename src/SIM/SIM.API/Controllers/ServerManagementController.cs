using MediatR;
using Microsoft.AspNetCore.Mvc;
using SIM.Application.UseCases.ManagementAgentClient.Commands.RestartContainer;
using SIM.Application.UseCases.ManagementAgentClient.Commands.StartContainer;
using SIM.Application.UseCases.ManagementAgentClient.Commands.StopContainer;
using SIM.Application.UseCases.ManagementAgentClient.Queries.GetContainerLogs;
using SIM.Application.UseCases.ManagementAgentClient.Queries.GetContainers;
using SIM.Application.UseCases.ManagementAgentClient.Queries.GetServerProcesses;

namespace SIM.API.Controllers;

[ApiController]
[Route("api/servers")]
public class ServerManagementController : ControllerBase
{
    private readonly ISender _sender;

    public ServerManagementController(ISender mediator)
    {
        _sender = mediator;
    }

    [HttpGet("{id}/processes")]
    public async Task<IActionResult> GetProcesses(Guid id)
    {
        var result = await _sender.Send(
            new GetServerProcessesQuery(id)
        );

        return Ok(result);
    }
    
    [HttpGet("{serverId}/containers")]
    public async Task<IActionResult> GetContainers([FromRoute] Guid serverId, CancellationToken ct)
    {
        var result = await _sender.Send(new GetServerContainersQuery(serverId), ct);
        return Ok(result);
    }
    
    [HttpGet("{serverId}/containers/{containerId}/logs")]
    public async Task<IActionResult> GetContainerLogs(
        [FromRoute] Guid serverId, 
        [FromRoute] string containerId, 
        [FromQuery] int tail = 50, 
        CancellationToken ct = default)
    {
        var logs = await _sender.Send(new GetServerContainerLogsQuery(serverId, containerId, tail), ct);
        
        return Content(logs, "text/plain"); 
    }
    
    [HttpPost("{serverId}/containers/{containerId}/start")]
    public async Task<IActionResult> StartContainer([FromRoute] Guid serverId, [FromRoute] string containerId, CancellationToken ct)
    {
        var result = await _sender.Send(new StartContainerCommand(serverId, containerId), ct);
        return result ? Ok(new { message = "Container started successfully" }) : BadRequest("Failed to start container");
    }

    [HttpPost("{serverId}/containers/{containerId}/stop")]
    public async Task<IActionResult> StopContainer([FromRoute] Guid serverId, [FromRoute] string containerId, CancellationToken ct)
    {
        var result = await _sender.Send(new StopContainerCommand(serverId, containerId), ct);
        return result ? Ok(new { message = "Container stopped successfully" }) : BadRequest("Failed to stop container");
    }

    [HttpPost("{serverId}/containers/{containerId}/restart")]
    public async Task<IActionResult> RestartContainer([FromRoute] Guid serverId, [FromRoute] string containerId, CancellationToken ct)
    {
        var result = await _sender.Send(new RestartContainerCommand(serverId, containerId), ct);
        return result ? Ok(new { message = "Container restarted successfully" }) : BadRequest("Failed to restart container");
    }
}