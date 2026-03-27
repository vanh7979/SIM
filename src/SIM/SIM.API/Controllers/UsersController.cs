using System.Security.Claims;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SIM.API.Filters;
using SIM.API.Requests;
using SIM.Application.Constants;
using SIM.Application.UseCases.Users.Commands.ChangeUserRole;
using SIM.Application.UseCases.Users.Commands.ChangeUserStatus;
using SIM.Application.UseCases.Users.Commands.DeleteUser;
using SIM.Application.UseCases.Users.Queries.GetUserById;
using SIM.Application.UseCases.Users.Queries.GetUsers;

namespace SIM.API.Controllers;

[Route("users")]
[ApiController]
[Authorize(Roles = "Admin")]
public class UsersController : ControllerBase
{
    private static readonly string[] AllowedRoles = { "Admin", "User" };

    private readonly ISender _sender;

    public UsersController(ISender sender) => _sender = sender;

    [HttpGet]
    public async Task<IActionResult> GetUsers(
        [FromQuery] string? role,
        [FromQuery] bool?   status,
        CancellationToken   ct)
    {
        var users = await _sender.Send(new GetUsersQuery { Role = role, IsActive = status }, ct);
        return Ok(users);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetUser(Guid id, CancellationToken ct)
    {
        var user = await _sender.Send(new GetUserByIdQuery { Id = id }, ct);
        return Ok(user);
    }

    [HttpPut("{id:guid}/role")]
    public async Task<IActionResult> ChangeRole(
        Guid id,
        [FromBody] ChangeRoleRequest body,
        CancellationToken ct)
    {
        if (!AllowedRoles.Contains(body.Role))
            return BadRequest(new { message = $"Invalid role. Allowed values: {string.Join(", ", AllowedRoles)}" });

        await _sender.Send(new ChangeUserRoleCommand { Id = id, NewRole = body.Role }, ct);
        return Ok(new { message = "Role updated successfully." });
    }

    [HttpPut("{id:guid}/status")]
    public async Task<IActionResult> ChangeStatus(
        Guid id,
        [FromBody] ChangeStatusRequest body,
        CancellationToken ct)
    {
        await _sender.Send(new ChangeUserStatusCommand { Id = id, IsActive = body.IsActive }, ct);
        return Ok(new { message = body.IsActive ? "User account activated." : "User account deactivated." });
    }

    [AuditLog(AuditActions.UserDeleted, AuditCategories.User)]
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteUser(Guid id, CancellationToken ct)
    {
        var currentAdminId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        await _sender.Send(new DeleteUserCommand
        {
            TargetUserId   = id,
            CurrentAdminId = currentAdminId,
        }, ct);
        return Ok(new { message = "User deleted successfully." });
    }
}

