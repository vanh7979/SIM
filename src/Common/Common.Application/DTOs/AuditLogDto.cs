namespace Common.Application.DTOs;

public class AuditLogDto
{
    public Guid Id { get; set; }
    public DateTimeOffset Timestamp { get; set; }
    public string Username { get; set; } = string.Empty;
    public Guid? UserId { get; set; }
    public string Action { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public Guid? ServerId { get; set; }
    public string? ServerName { get; set; }
    public string? Resource { get; set; }
    public string? Metadata { get; set; }
    public string? IpAddress { get; set; }
}