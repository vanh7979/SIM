
namespace Common.Application.Alert;

public class SmtpOptions
{
    public string Host { get; set; } = default!;
    public int Port { get; set; }

    public string From { get; set; } = default!;
    public string To { get; set; } = default!;

    public string Username { get; set; } = default!;
    public string AppPassword { get; set; } = default!;

    public bool EnableSsl { get; set; }
}
