using Common.Application.Interfaces;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SIM.API.Filters;
using SIM.Application.UseCases.Containers.Commands.RestartContainer;
using SIM.Application.UseCases.Containers.Commands.StartContainer;
using SIM.Application.UseCases.Containers.Commands.StopContainer;
using SIM.Application.UseCases.Containers.Commands.KillContainer;
using SIM.Application.UseCases.Containers.Queries.GetContainerLogs;
using SIM.Application.UseCases.Containers.Queries.GetContainers;
using SIM.Domain.Entities;

namespace SIM.API.Controllers;

[Route("containers")]
[ApiController]
[Authorize]
[RequireServerAccess]
public class ContainersController : ControllerBase
{
    private readonly ISender _sender;
    private readonly IContainerAgentClient _containerClient;
    private readonly IReadRepository<Server> _serverRepo;

    public ContainersController(ISender sender, IContainerAgentClient containerClient, IReadRepository<Server> serverRepo)
    {
        _sender          = sender;
        _containerClient = containerClient;
        _serverRepo      = serverRepo;
    }

    [HttpGet]
    public async Task<IActionResult> GetContainers([FromQuery] Guid serverId, CancellationToken ct)
    {
        var result = await _sender.Send(new GetContainersQuery { ServerId = serverId }, ct);
        return Ok(result);
    }

    [HttpGet("logs")]
    public async Task<IActionResult> GetLogs(
        [FromQuery] Guid serverId,
        [FromQuery] string containerId,
        [FromQuery] int tail = 50,
        CancellationToken ct = default)
    {
        var logs = await _sender.Send(new GetContainerLogsQuery
        {
            ServerId    = serverId,
            ContainerId = containerId,
            Tail        = tail
        }, ct);

        return Content(logs, "text/plain");
    }

    [HttpPost("start")]
    public async Task<IActionResult> Start([FromBody] StartContainerCommand command, CancellationToken ct)
    {
        var result = await _sender.Send(command, ct);
        return result ? Ok(new { message = "Container started." }) : BadRequest("Failed to start container.");
    }

    [HttpPost("stop")]
    public async Task<IActionResult> Stop([FromBody] StopContainerCommand command, CancellationToken ct)
    {
        var result = await _sender.Send(command, ct);
        return result ? Ok(new { message = "Container stopped." }) : BadRequest("Failed to stop container.");
    }

    [HttpPost("restart")]
    public async Task<IActionResult> Restart([FromBody] RestartContainerCommand command, CancellationToken ct)
    {
        var result = await _sender.Send(command, ct);
        return result ? Ok(new { message = "Container restarted." }) : BadRequest("Failed to restart container.");
    }

    [HttpPost("kill")]
    public async Task<IActionResult> Kill([FromBody] KillContainerCommand command, CancellationToken ct)
    {
        var result = await _sender.Send(command, ct);
        return result ? Ok(new { message = "Container killed." }) : BadRequest("Failed to kill container.");
    }

    [HttpGet("stats/batch")]
    public async Task<IActionResult> GetStatsBatch([FromQuery] Guid serverId, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == serverId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct);

        if (string.IsNullOrEmpty(agentUrl)) return NotFound();

        try
        {
            var stats = await _containerClient.GetContainersWithStatsAsync(agentUrl, ct);
            return Ok(stats);
        }
        catch
        {
            return Ok(new List<Common.Application.DTOs.ContainerDto>());
        }
    }
}
