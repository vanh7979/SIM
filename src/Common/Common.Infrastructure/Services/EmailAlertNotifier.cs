using System.Net;
using System.Net.Mail;
using Common.Application.Alert;
using Common.Application.Interfaces;

namespace Common.Infrastructure.Services;

public class EmailAlertNotifier : IAlertNotifier
{
    private readonly SmtpOptions _options;

    public EmailAlertNotifier(SmtpOptions options)
    {
        _options = options;
    }

    public async Task SendAsync(string subject, string body, CancellationToken ct)
    {
        var client = new SmtpClient(_options.Host, _options.Port)
        {
            EnableSsl = _options.EnableSsl,
            Credentials = new NetworkCredential(_options.Username, _options.AppPassword)
        };

        var mail = new MailMessage(_options.From, _options.To, subject, body);

        await client.SendMailAsync(mail, ct);
    }
}