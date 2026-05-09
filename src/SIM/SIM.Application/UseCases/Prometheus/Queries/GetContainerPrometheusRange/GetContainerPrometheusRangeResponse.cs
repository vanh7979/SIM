using SIM.Application.UseCases.Prometheus.Queries.GetGpuPrometheusRange;

namespace SIM.Application.UseCases.Prometheus.Queries.GetContainerPrometheusRange;

public class ContainerPrometheusRangeResponse
{
    public List<GpuTimeSeriesPointDto> CpuPercent    { get; set; } = new();
    public List<GpuTimeSeriesPointDto> MemoryPercent { get; set; } = new();
    public List<GpuTimeSeriesPointDto> MemoryUsedMb  { get; set; } = new();
    public bool HasData => CpuPercent.Count > 0 || MemoryPercent.Count > 0;
}
