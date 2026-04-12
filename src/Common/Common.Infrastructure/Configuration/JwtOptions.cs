namespace Common.Infrastructure.Configuration;

/// <summary>
/// Strongly-typed binding for the "Jwt" section in appsettings.
/// Secret values (Key) must come from User Secrets (dev) or environment variables (prod).
/// </summary>
public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    /// <summary>HMAC-SHA256 signing key. Minimum 32 chars. Loaded from User Secrets / env vars.</summary>
    public string Key { get; set; } = null!;

    public string Issuer { get; set; } = null!;

    public string Audience { get; set; } = null!;

    /// <summary>Token lifetime in MINUTES (not days).</summary>
    public int ExpiresInMinutes { get; set; } = 480;
}
