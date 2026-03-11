using MediatR;
using Microsoft.AspNetCore.Mvc;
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
}