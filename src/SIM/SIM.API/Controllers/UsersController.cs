using System.Security.Claims;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SIM.API.Filters;
using SIM.API.Requests;
using SIM.Application.Constants;
using SIM.Application.UseCases.Users.Commands.ChangeUserRole;
using SIM.Application.UseCases.Users.Commands.ChangeUserStatus;
using SIM.Application.UseCases.Users.Commands.CreateUser;
using SIM.Application.UseCases.Users.Commands.DeleteUser;
using SIM.Application.UseCases.Users.Commands.UpdateMyProfile;
using SIM.Application.UseCases.Users.Commands.UpdateUser;
using SIM.Application.UseCases.Users.Commands.UpdateUserServerPermissions;
using SIM.Application.UseCases.Users.Queries.GetUserById;
using SIM.Application.UseCases.Users.Queries.GetUserServerPermissions;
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
        [FromQuery] string? search,
        [FromQuery] string? role,
        [FromQuery] bool? status,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 50,
        CancellationToken ct = default)
    {
        var users = await _sender.Send(new GetUsersQuery
        {
            Search = search,
            Role = role,
            IsActive = status,
            Page = page,
            PageSize = pageSize,
        }, ct);
        return Ok(users);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetUser(Guid id, CancellationToken ct)
    {
        var user = await _sender.Send(new GetUserByIdQuery { Id = id }, ct);
        return Ok(user);
    }

    [AuditLog(AuditActions.UserRoleChange, AuditCategories.User)]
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

    [AuditLog(AuditActions.UserStatusChange, AuditCategories.User)]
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
            TargetUserId = id,
            CurrentAdminId = currentAdminId,
        }, ct);
        return Ok(new { message = "User deleted successfully." });
    }

    [AuditLog(AuditActions.UserProfileUpdate, AuditCategories.User)]
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> UpdateUserProfile(
        Guid id,
        [FromBody] UpdateUserRequest body,
        CancellationToken ct)
    {
        await _sender.Send(new UpdateUserCommand
        {
            Id       = id,
            FullName = body.FullName,
            Email    = body.Email,
        }, ct);
        return Ok(new { message = "User profile updated successfully." });
    }

    [AuditLog(AuditActions.UserCreated, AuditCategories.User)]
    [HttpPost]
    public async Task<IActionResult> CreateUser(
        [FromBody] CreateUserRequest body,
        CancellationToken ct)
    {
        if (!AllowedRoles.Contains(body.Role))
            return BadRequest(new { message = $"Invalid role. Allowed values: {string.Join(", ", AllowedRoles)}" });

        var id = await _sender.Send(new CreateUserCommand
        {
            Username = body.Username,
            Email = body.Email,
            FullName = body.FullName,
            Password = body.Password,
            Role = body.Role,
        }, ct);

        return CreatedAtAction(nameof(GetUser), new { id }, new { id, message = "User created successfully." });
    }

    [HttpGet("{id:guid}/server-permissions")]
    public async Task<IActionResult> GetServerPermissions(Guid id, CancellationToken ct)
    {
        var serverIds = await _sender.Send(
            new GetUserServerPermissionsQuery { UserId = id }, ct);

        return Ok(serverIds);
    }

    [HttpPut("{id:guid}/server-permissions")]
    public async Task<IActionResult> UpdateServerPermissions(
        Guid id,
        [FromBody] List<Guid> serverIds,
        CancellationToken ct)
    {
        await _sender.Send(new UpdateUserServerPermissionsCommand
        {
            UserId    = id,
            ServerIds = serverIds,
        }, ct);

        return Ok(new { message = "Server permissions updated." });
    }

    [Authorize]
    [HttpPatch("me")]
    public async Task<IActionResult> UpdateMyProfile(
        [FromBody] UpdateMyProfileRequest body,
        CancellationToken ct)
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        await _sender.Send(new UpdateMyProfileCommand
        {
            UserId = userId,
            FullName = body.FullName,
            Email = body.Email,
        }, ct);

        return Ok(new { message = "Profile updated successfully." });
    }
}