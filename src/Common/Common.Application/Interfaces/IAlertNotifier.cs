namespace Common.Application.Interfaces;

public interface IAlertNotifier
{
    Task SendAsync(List<string> toEmails, string subject, string body, CancellationToken ct);
}