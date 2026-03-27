namespace Common.Application.Interfaces;

public interface IAuditLogService
{
    Task LogAsync(
        string            action,
        string            category,
        string            username,
        Guid?             userId       = null,
        Guid?             serverId     = null,
        string?           serverName   = null,
        string?           resource     = null,
        object?           metadata     = null,
        string            status       = "success",
        string?           errorMessage = null,
        string?           ipAddress    = null,
        string?           sessionId    = null,
        string?           command      = null,
        CancellationToken ct           = default);
}
