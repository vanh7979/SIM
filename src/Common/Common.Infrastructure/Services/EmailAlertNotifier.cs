using Common.Application.Alert;
using Common.Application.Interfaces;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Logging;
using MimeKit;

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

        var message = new MimeMessage();
        message.From.Add(MailboxAddress.Parse(_options.From));
        message.Subject = subject;
        message.Body = new TextPart("plain") { Text = body };

        foreach (var email in validEmails)
            message.To.Add(MailboxAddress.Parse(email));

        using var client = new SmtpClient();
        await client.ConnectAsync(_options.Host, _options.Port, SecureSocketOptions.StartTls, ct);
        await client.AuthenticateAsync(_options.Username, _options.AppPassword, ct);
        await client.SendAsync(message, ct);
        await client.DisconnectAsync(true, ct);
    }
}