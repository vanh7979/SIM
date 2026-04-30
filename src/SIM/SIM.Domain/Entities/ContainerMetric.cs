using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace SIM.Domain.Entities;

[Index(nameof(ServerId), nameof(Timestamp), IsDescending = new[] { false, true })]
[Index(nameof(ContainerName), nameof(Timestamp), IsDescending = new[] { false, true })]
public class ContainerMetric
{
    public Guid Id { get; init; } = Guid.CreateVersion7();

    public Guid ServerId { get; init; }
    public Server Server { get; init; } = null!;

    [Required, MaxLength(100)]
    public string ContainerId { get; init; } = string.Empty;

    [Required, MaxLength(255)]
    public string ContainerName { get; init; } = string.Empty;

    public double CpuPercent { get; init; }
    public double MemoryPercent { get; init; }
    public double MemoryUsedMb { get; init; }
    public double GpuMemoryUsedMb { get; init; }

    public DateTimeOffset Timestamp { get; init; } = DateTimeOffset.UtcNow;
}
