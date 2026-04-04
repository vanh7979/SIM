using Common.Application.DTOs.Docker;
using MediatR;

namespace SIM.Application.UseCases.Docker.Images.Commands.PullDockerImage;

public class PullDockerImageCommand : IRequest<DockerPulledImageDto>
{
    public Guid ServerId { get; set; }
    public string ImageName { get; set; } = string.Empty;
}
