namespace Common.Application.Interfaces;

public interface IAlertNotifier
{
    Task SendAsync(string subject, string body, CancellationToken ct);
}