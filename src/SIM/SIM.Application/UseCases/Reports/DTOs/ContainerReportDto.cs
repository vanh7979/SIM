namespace SIM.Application.UseCases.Reports.DTOs;

public class ContainerReportDto
{
    public string ContainerName { get; set; } = string.Empty;
    public Guid ServerId { get; set; }
    public string ServerName { get; set; } = string.Empty;
    public double AvgCpu { get; set; }
    public double MaxCpu { get; set; }
    public double AvgMemory { get; set; }
    public double MaxMemory { get; set; }
    public double AvgMemoryMb { get; set; }
    public double MaxMemoryMb { get; set; }
    public int DataPoints { get; set; }
}

public class ContainerTimeSeriesDto
{
    public DateTimeOffset Timestamp { get; set; }
    public double CpuPercent { get; set; }
    public double MemoryPercent { get; set; }
    public double MemoryUsedMb { get; set; }
}

public class ContainerReportResponse
{
    public List<ContainerReportDto> Summary { get; set; } = new();
    public List<ContainerTimeSeriesDto> TimeSeries { get; set; } = new();
}
