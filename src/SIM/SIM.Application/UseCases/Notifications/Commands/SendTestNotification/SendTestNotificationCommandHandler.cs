using Common.Application.Interfaces;
using MediatR;

namespace SIM.Application.UseCases.Notifications.Commands.SendTestNotification;

public class SendTestNotificationCommandHandler : IRequestHandler<SendTestNotificationCommand>
{
    private const string TestSubject = "[SIM] Test Notification";
    private const string TestMessage = "This is a test notification from the Server Infrastructure Monitoring and Management System. If you received this, your alert configuration is working correctly.";

    private readonly IAlertNotifier    _emailNotifier;
    private readonly ITelegramNotifier _telegramNotifier;

    public SendTestNotificationCommandHandler(
        IAlertNotifier    emailNotifier,
        ITelegramNotifier telegramNotifier)
    {
        _emailNotifier    = emailNotifier;
        _telegramNotifier = telegramNotifier;
    }

    public async Task Handle(SendTestNotificationCommand request, CancellationToken ct)
    {
        switch (request.Type.ToUpperInvariant())
        {
            case "EMAIL":
                await _emailNotifier.SendAsync(
                    [request.Target],
                    TestSubject,
                    TestMessage,
                    ct);
                break;

            case "TELEGRAM":
                await _telegramNotifier.SendAsync(request.Target, TestMessage, ct);
                break;

            default:
                throw new ArgumentException($"Unsupported notification type '{request.Type}'. Allowed: Email, Telegram.");
        }
    }
}
