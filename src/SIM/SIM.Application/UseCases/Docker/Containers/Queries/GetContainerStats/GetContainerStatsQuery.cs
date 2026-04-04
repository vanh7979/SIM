using Common.Application.DTOs.Docker;
using MediatR;

namespace SIM.Application.UseCases.Docker.Containers.Queries.GetContainerStats;

public class GetContainerStatsQuery : IRequest<DockerContainerStatsDto>
{
    public Guid ServerId { get; set; }
    public string ContainerId { get; set; } = string.Empty;
}
