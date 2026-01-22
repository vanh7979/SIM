using MediatR;

namespace SIM.Application.UseCases.Prometheus.Queries.GetServerStatus;

public sealed record GetServersStatusQuery : IRequest<List<GetServersStatusResponse>>;