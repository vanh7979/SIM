using Common.Application.DTOs.Docker;
using MediatR;

namespace SIM.Application.UseCases.Docker.Volumes.Commands.CreateDockerVolume;

public class CreateDockerVolumeCommand : IRequest<DockerVolumeDto>
{
    public Guid ServerId { get; set; }
    public string Name { get; set; } = string.Empty;
}
