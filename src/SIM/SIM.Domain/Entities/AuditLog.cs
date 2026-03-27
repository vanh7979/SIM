using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace SIM.Domain.Entities;

[Index(nameof(Timestamp), IsDescending = new[] { true })] 
[Index(nameof(Action))]
[Index(nameof(Category))]
[Index(nameof(UserId))]
[Index(nameof(ServerId))]
public class AuditLog
{
    public Guid Id { get; init; } = Guid.CreateVersion7();
    public DateTimeOffset Timestamp { get; init; } = DateTimeOffset.UtcNow;

    public Guid? UserId { get; init; }
    public User? User { get; init; }

    [Required]
    [MaxLength(255)]
    public string Username { get; init; } = null!;

    [MaxLength(100)]
    public string? IpAddress { get; init; }

    [Required]
    [MaxLength(100)]
    public string Action { get; init; } = null!;

    [Required]
    [MaxLength(100)]
    public string Category { get; init; } = null!;

    [Required]
    [MaxLength(50)]
    public string Status { get; init; } = "success";

    public Guid? ServerId { get; init; }
    public Server? Server { get; init; }

    [MaxLength(255)]
    public string? ServerName { get; init; }

    [MaxLength(1000)]
    public string? Resource { get; init; }
    public string? Metadata { get; init; }
    public string? ErrorMessage { get; init; }

    [MaxLength(255)]
    public string? SessionId { get; init; }
    public string? Command { get; init; }
}