using System.Security.Claims;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SIM.API.Requests;
using SIM.Application.UseCases.Auth.Commands.ChangePassword;
using SIM.Application.UseCases.Auth.Commands.Login;
using SIM.Application.UseCases.Auth.Commands.Register;
using SIM.Application.UseCases.Auth.Commands.ResetPassword;
using SIM.Application.UseCases.Users.Queries.GetUserById;

namespace SIM.API.Controllers;

[Route("auth")]
[ApiController]
public class AuthController : ControllerBase
{
    private readonly ISender _sender;

    public AuthController(ISender sender)
    {
        _sender = sender;
    }

    [HttpPost("login")]
    [EnableRateLimiting("login")]
    public async Task<IActionResult> Login([FromBody] LoginCommand command, CancellationToken ct)
    {
        var response = await _sender.Send(command, ct);
        return Ok(response);
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterCommand command, CancellationToken ct)
    {
        var response = await _sender.Send(command, ct);
        return Ok(response);
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<IActionResult> GetMe(CancellationToken ct)
    {
        var currentUserId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var user = await _sender.Send(new GetUserByIdQuery { Id = currentUserId }, ct);
        return Ok(user);
    }

    // PUT /api/auth/change-password
    [HttpPut("change-password")]
    [Authorize]
    public async Task<IActionResult> ChangePassword(
        [FromBody] ChangePasswordRequest body,
        CancellationToken ct)
    {
        var currentUserId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        await _sender.Send(new ChangePasswordCommand
        {
            UserId      = currentUserId,
            OldPassword = body.OldPassword,
            NewPassword = body.NewPassword,
        }, ct);
        return Ok(new { message = "Password changed successfully." });
    }

    // PUT /api/auth/reset-password/{id}
    [HttpPut("reset-password/{id:guid}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> ResetPassword(
        Guid id,
        [FromBody] ResetPasswordRequest body,
        CancellationToken ct)
    {
        await _sender.Send(new ResetPasswordCommand
        {
            TargetUserId = id,
            NewPassword  = body.NewPassword,
        }, ct);
        return Ok(new { message = "Password reset successfully." });
    }
}

