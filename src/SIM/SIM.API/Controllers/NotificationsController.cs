using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SIM.API.Requests;
using SIM.Application.UseCases.Notifications.Commands.SendTestNotification;

namespace SIM.API.Controllers;

[Route("notifications")]
[ApiController]
[Authorize(Roles = "Admin")]
public class NotificationsController : ControllerBase
{
    private static readonly string[] AllowedTypes = { "Email", "Telegram" };

    private readonly ISender _sender;

    public NotificationsController(ISender sender) => _sender = sender;

    [HttpPost("test")]
    public async Task<IActionResult> SendTest(
        [FromBody] SendTestNotificationRequest body,
        CancellationToken ct)
    {
        if (!AllowedTypes.Contains(body.Type, StringComparer.OrdinalIgnoreCase))
            return BadRequest(new { message = $"Invalid type. Allowed values: {string.Join(", ", AllowedTypes)}" });

        if (string.IsNullOrWhiteSpace(body.Target))
            return BadRequest(new { message = "Target must not be empty." });

        await _sender.Send(new SendTestNotificationCommand
        {
            Type   = body.Type,
            Target = body.Target,
        }, ct);

        return Ok(new { message = $"Test {body.Type} notification sent to '{body.Target}'." });
    }
}
