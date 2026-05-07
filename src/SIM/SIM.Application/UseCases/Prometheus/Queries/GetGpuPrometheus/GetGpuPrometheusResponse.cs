namespace SIM.Application.UseCases.Prometheus.Queries.GetGpuPrometheus;

public class GpuPrometheusResponse
{
    public List<GpuCardPrometheusDto> GpuCards { get; set; } = new();
    public List<GpuContainerRealtimePrometheusDto> ContainerUsage { get; set; } = new();
    public bool HasGpu => GpuCards.Count > 0;
}

public class GpuCardPrometheusDto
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

public class GpuContainerRealtimePrometheusDto
{
    public string ContainerName { get; set; } = string.Empty;
    public double GpuMemoryUsedMb { get; set; }
}

public class GpuContainerUsagePrometheusResponse
{
    public List<GpuContainerRealtimePrometheusDto> ContainerUsage { get; set; } = new();
    public bool HasGpu => ContainerUsage.Count > 0;
}