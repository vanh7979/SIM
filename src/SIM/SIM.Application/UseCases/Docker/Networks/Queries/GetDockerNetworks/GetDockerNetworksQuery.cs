using Common.Application.DTOs.Docker;
using MediatR;

namespace SIM.Application.UseCases.Docker.Networks.Queries.GetDockerNetworks;

public class GetDockerNetworksQuery : IRequest<List<DockerNetworkDto>>
{
    public Guid ServerId { get; set; }
}
