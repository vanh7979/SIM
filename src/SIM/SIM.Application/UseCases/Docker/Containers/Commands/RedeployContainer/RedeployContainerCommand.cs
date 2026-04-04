using Common.Application.DTOs.Docker;
using MediatR;

namespace SIM.Application.UseCases.Docker.Containers.Commands.RedeployContainer;

public class RedeployContainerCommand : IRequest<DockerRedeployResultDto>
{
    public Guid ServerId { get; set; }
    public string ContainerName { get; set; } = string.Empty;
    public string ImageName { get; set; } = string.Empty;
}
