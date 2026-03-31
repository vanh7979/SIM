using System.Net;
using System.Net.Mail;
using Common.Application.Alert;
using Common.Application.Interfaces;
using Microsoft.Extensions.Logging;

namespace Common.Infrastructure.Services;

public class EmailAlertNotifier : IAlertNotifier
{
    private readonly SmtpOptions _options;
    private readonly ILogger<EmailAlertNotifier> _logger;

    public EmailAlertNotifier(SmtpOptions options, ILogger<EmailAlertNotifier> logger)
    {
        _options = options;
        _logger  = logger;
    }

    public async Task SendAsync(List<string> toEmails, string subject, string body, CancellationToken ct)
    {
        var validEmails = toEmails
            .Where(e => !string.IsNullOrWhiteSpace(e))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var skipped = toEmails.Count - validEmails.Count;
        if (skipped > 0)
            _logger.LogWarning("Skipped {Count} invalid/duplicate email(s) before sending alert.", skipped);

        if (validEmails.Count == 0)
        {
            _logger.LogWarning("No valid recipients for alert '{Subject}'. Email not sent.", subject);
            return;
        }

        _logger.LogInformation("Sending alert '{Subject}' to {Count} recipient(s) via BCC.", subject, validEmails.Count);

        using var client = new SmtpClient(_options.Host, _options.Port);
        client.EnableSsl = _options.EnableSsl;
        client.Credentials = new NetworkCredential(_options.Username, _options.AppPassword);

        using var message = new MailMessage();
        message.From = new MailAddress(_options.From);
        message.Subject = subject;
        message.Body = body;

        foreach (var email in validEmails)
            message.To.Add(email);

        await client.SendMailAsync(message, ct);
    }
}
