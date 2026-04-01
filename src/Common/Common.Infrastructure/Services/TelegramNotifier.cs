using System.Net.Http.Json;
using Common.Application.Interfaces;
using Common.Infrastructure.Configuration;
using Microsoft.Extensions.Logging;

namespace Common.Infrastructure.Services;

public class TelegramNotifier : ITelegramNotifier
{
    private readonly HttpClient                   _http;
    private readonly TelegramOptions              _options;
    private readonly ILogger<TelegramNotifier>    _logger;

    public TelegramNotifier(
        HttpClient                http,
        TelegramOptions           options,
        ILogger<TelegramNotifier> logger)
    {
        _http    = http;
        _options = options;
        _logger  = logger;
    }

    public async Task SendAsync(string chatId, string message, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(_options.BotToken))
            throw new InvalidOperationException(
                "Telegram:BotToken is not configured. Set it in appsettings or via the Telegram__BotToken environment variable.");

        var url = $"https://api.telegram.org/bot{_options.BotToken}/sendMessage";

        var payload = new { chat_id = chatId, text = message };

        var response = await _http.PostAsJsonAsync(url, payload, ct);

        if (!response.IsSuccessStatusCode)
        {
            var error = await response.Content.ReadAsStringAsync(ct);
            _logger.LogError("Telegram API error ({Status}): {Error}", (int)response.StatusCode, error);
            throw new InvalidOperationException($"Telegram API returned {(int)response.StatusCode}: {error}");
        }
    }
}
