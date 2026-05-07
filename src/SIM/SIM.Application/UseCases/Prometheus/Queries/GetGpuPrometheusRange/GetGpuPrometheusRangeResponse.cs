namespace SIM.Application.UseCases.Prometheus.Queries.GetGpuPrometheusRange;

public class GpuPrometheusRangeResponse
{
    public List<GpuCardRangeDto> GpuCards { get; set; } = new();
    public List<GpuContainerRangeDto> ContainerUsage { get; set; } = new();
    public bool HasGpu => GpuCards.Count > 0;
}

public class GpuCardRangeDto
{
    public int GpuIndex { get; set; }
    public string GpuName { get; set; } = "";
    public List<GpuTimeSeriesPointDto> Utilization { get; set; } = new();
    public List<GpuTimeSeriesPointDto> MemoryUsedMb { get; set; } = new();
    public List<GpuTimeSeriesPointDto> TemperatureCelsius { get; set; } = new();
    public List<GpuTimeSeriesPointDto> PowerDrawWatts { get; set; } = new();
}

public class GpuContainerRangeDto
{
    public string ContainerName { get; set; } = "";
    public List<GpuTimeSeriesPointDto> MemoryUsedMb { get; set; } = new();
}

public class GpuTimeSeriesPointDto
{
    public long Timestamp { get; set; }
    public double Value { get; set; }
}
