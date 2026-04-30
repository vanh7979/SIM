namespace SIM.Application.UseCases.Reports.DTOs;

public class GpuCardDto
{
    public int GpuIndex { get; set; }
    public string GpuName { get; set; } = string.Empty;
    public double UtilizationPercent { get; set; }
    public double MemoryTotalMb { get; set; }
    public double MemoryUsedMb { get; set; }
    public double TemperatureCelsius { get; set; }
    public double PowerDrawWatts { get; set; }
    public double PowerLimitWatts { get; set; }
    public double FanSpeedPercent { get; set; }
}

public class GpuContainerRealtimeDto
{
    public string ContainerName { get; set; } = string.Empty;
    public double GpuMemoryUsedMb { get; set; }
}

public class GpuRealtimeResponse
{
    public List<GpuCardDto> GpuCards { get; set; } = new();
    public List<GpuContainerRealtimeDto> ContainerUsage { get; set; } = new();
    public bool HasGpu { get; set; }
}

public class GpuContainerUsageDto
{
    public string ContainerName { get; set; } = string.Empty;
    public double AvgGpuMemoryMb { get; set; }
    public double MaxGpuMemoryMb { get; set; }
    public int DataPoints { get; set; }
}

public class GpuReportResponse
{
    public List<GpuContainerUsageDto> ContainerUsage { get; set; } = new();
    public bool HasGpuData { get; set; }
}

public class GpuDailyDataPointDto
{
    public string Date { get; set; } = string.Empty;
    public string ContainerName { get; set; } = string.Empty;
    public double AvgGpuMemoryMb { get; set; }
    public double MaxGpuMemoryMb { get; set; }
}

public class GpuDailyReportResponse
{
    public List<GpuDailyDataPointDto> DataPoints { get; set; } = new();
    public List<string> Containers { get; set; } = new();
}

public class GpuAvailabilityResponse
{
    public bool HasGpu { get; set; }
}
