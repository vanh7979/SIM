using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SIM.API.Filters;

using SIM.Application.Constants;
using SIM.Application.UseCases.Servers.Commands.CreateServer;
using SIM.Application.UseCases.Servers.Commands.DeleteServer;
using SIM.Application.UseCases.Servers.Commands.TestConnection;
using SIM.Application.UseCases.Servers.Commands.UpdateServer;
using SIM.Application.UseCases.Servers.Queries.GetServerById;
using SIM.Application.UseCases.Servers.Queries.GetServers;

namespace SIM.API.Controllers;

[Route("servers")]
[ApiController]
[Authorize]
public class ServersController : ControllerBase
{
    private readonly ISender _sender;

    public ServersController(ISender sender)
    {
        _sender = sender;
    }

    [HttpGet("{id:guid}")]
    [RequireServerAccess("id")]
    public async Task<IActionResult> GetServerById(Guid id, CancellationToken ct)
    {
        var result = await _sender.Send(new GetServerByIdQuery { Id = id }, ct);
        if (result is null)
            return NotFound();
        return Ok(result);
    }

    [HttpGet]
    public async Task<IActionResult> GetServers([FromQuery] bool? isActive, [FromQuery] string? role, CancellationToken ct)
    {
        var result = await _sender.Send(new GetServersQuery { IsActive = isActive, Role = role }, ct);
        return Ok(result);
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("test-connection")]
    public async Task<IActionResult> TestConnection([FromBody] TestConnectionCommand command, CancellationToken ct)
    {
        var isConnected = await _sender.Send(command, ct);

        if (isConnected)
        {
            return Ok(new { message = "Connection successful! The Agent is up and running." });
        }

        return BadRequest(
            "Unable to connect to the Agent. Please verify the IP address, Port, or Firewall configurations.");
    }

    [Authorize(Roles = "Admin")]
    [AuditLog(AuditActions.ServerAdd, AuditCategories.Server, serverIdFromResponse: true)]
    [HttpPost]
    public async Task<IActionResult> CreateServer([FromBody] CreateServerCommand command, CancellationToken ct)
    {
        var serverId = await _sender.Send(command, ct);

        return Ok(new
        {
            id = serverId,
            message = "Server created successfully."
        });
    }

    [Authorize(Roles = "Admin")]
    [AuditLog(AuditActions.ServerUpdate, AuditCategories.Server, serverIdFromRoute: true)]
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> UpdateServer(Guid id, [FromBody] UpdateServerCommand command, CancellationToken ct)
    {
        if (id != command.Id)
        {
            return BadRequest("ID mismatch between route parameter and request body.");
        }

        var result = await _sender.Send(command, ct);

        if (result)
        {
            return Ok(new { message = "Server updated successfully." });
        }

        return BadRequest("Failed to update server.");
    }

    [Authorize(Roles = "Admin")]
    [AuditLog(AuditActions.ServerDelete, AuditCategories.Server, serverIdFromRoute: true)]
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteServer(Guid id, CancellationToken ct)
    {
        var result = await _sender.Send(new DeleteServerCommand { Id = id }, ct);

        if (result)
        {
            return Ok(new { message = "Server deleted successfully." });
        }

        return BadRequest("Failed to delete server.");
    }
}