namespace Common.Infrastructure.Configuration;

/// <summary>
/// Strongly-typed binding for the "Agent" section in appsettings.
/// Secret values (ApiKey) must come from User Secrets (dev) or environment variables (prod).
/// </summary>
public sealed class AgentOptions
{
    public const string SectionName = "Agent";

    /// <summary>Shared secret sent as X-AGENT-KEY header to every agent request.</summary>
    public string ApiKey { get; set; } = string.Empty;
}
