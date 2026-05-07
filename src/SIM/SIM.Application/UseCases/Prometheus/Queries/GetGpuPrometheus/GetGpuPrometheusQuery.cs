using MediatR;
using SIM.Application.UseCases.Reports.DTOs;

namespace SIM.Application.UseCases.Prometheus.Queries.GetGpuPrometheus;

public class GetGpuPrometheusQuery : IRequest<GpuPrometheusResponse>
{
    public Guid ServerId { get; set; }
}