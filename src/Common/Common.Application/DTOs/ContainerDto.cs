namespace Common.Application.DTOs;

public class ContainerDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? Image { get; set; }

    // Real-time resource stats
    public double? CpuPercent { get; set; }
    public double? MemoryPercent { get; set; }
    public double? MemoryUsedMb { get; set; }
    public double? MemoryLimitMb { get; set; }
}