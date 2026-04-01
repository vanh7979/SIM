using MediatR;

namespace SIM.Application.UseCases.Notifications.Commands.SendTestNotification;

public class SendTestNotificationCommand : IRequest
{
    /// <summary>"Email" or "Telegram"</summary>
    public string Type   { get; set; } = null!;

    /// <summary>Email address when Type is "Email"; Telegram chat ID when Type is "Telegram".</summary>
    public string Target { get; set; } = null!;
}
