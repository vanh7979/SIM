using MediatR;

namespace SIM.Application.UseCases.Docker.Containers.Commands.RedeployContainer;

public class RedeployContainerCommand : IRequest<Guid>
{
    public Guid   ServerId      { get; set; }
    public string ContainerName { get; set; } = string.Empty;
    public string ImageName     { get; set; } = string.Empty;
}
