namespace Common.Application.Interfaces;

public interface ITelegramNotifier
{
    /// <summary>Sends a message to the given Telegram chat ID.</summary>
    Task SendAsync(string chatId, string message, CancellationToken ct);
}
