using MediatR;

namespace SIM.Application.UseCases.Prometheus.Queries.GetGpuPrometheusRange;

public class GetGpuPrometheusRangeQuery : IRequest<GpuPrometheusRangeResponse>
{
    public Guid ServerId { get; set; }
    public string Range  { get; set; } = "1h";
}
