using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace SIM.Domain.Entities;

[Index(nameof(ServerId))]
[Index(nameof(ExecutedAt), IsDescending = new[] { true })]
public class DeployHistory
{
    public Guid Id { get; init; } = Guid.CreateVersion7();

    public Guid ServerId { get; init; }
    public Server Server { get; init; } = null!;

    [Required]
    [MaxLength(1000)]
    public string FilePath { get; init; } = null!;

    [MaxLength(255)]
    public string? ServiceName { get; init; }

    [MaxLength(500)]
    public string? ImageName { get; init; }

    [Required]
    [MaxLength(255)]
    public string ExecutedBy { get; init; } = null!;

    public DateTimeOffset ExecutedAt { get; init; } = DateTimeOffset.UtcNow;

    public bool Success { get; init; }
    public int ExitCode { get; init; }
    public string? Stdout { get; init; }
    public string? Stderr { get; init; }
}
