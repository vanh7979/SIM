using MediatR;

namespace SIM.Application.UseCases.Prometheus.Queries.GetServerMetrics;

public sealed record GetServerMetricsQuery(Guid ServerId) : IRequest<GetServerMetricsResponse>;
