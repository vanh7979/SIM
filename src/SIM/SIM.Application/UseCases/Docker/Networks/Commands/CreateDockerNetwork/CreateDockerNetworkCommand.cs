using Common.Application.DTOs.Docker;
using MediatR;

namespace SIM.Application.UseCases.Docker.Networks.Commands.CreateDockerNetwork;

public class CreateDockerNetworkCommand : IRequest<DockerNetworkDto>
{
    public Guid ServerId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Driver { get; set; } = "bridge";
}
