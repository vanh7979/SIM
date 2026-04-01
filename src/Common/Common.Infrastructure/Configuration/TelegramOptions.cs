namespace Common.Infrastructure.Configuration;

public class TelegramOptions
{
    public const string SectionName = "Telegram";

    /// <summary>Bot token obtained from @BotFather.</summary>
    public string BotToken { get; set; } = string.Empty;
}
