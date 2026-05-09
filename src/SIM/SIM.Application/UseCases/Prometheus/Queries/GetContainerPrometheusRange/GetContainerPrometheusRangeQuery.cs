using MediatR;

namespace SIM.Application.UseCases.Prometheus.Queries.GetContainerPrometheusRange;

public class GetContainerPrometheusRangeQuery : IRequest<ContainerPrometheusRangeResponse>
{
    public Guid   ServerId      { get; set; }
    public string Range         { get; set; } = "1h";
    public string ContainerName { get; set; } = "";
}
