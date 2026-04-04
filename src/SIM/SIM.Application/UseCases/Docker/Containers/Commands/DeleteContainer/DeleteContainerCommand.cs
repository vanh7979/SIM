using MediatR;

namespace SIM.Application.UseCases.Docker.Containers.Commands.DeleteContainer;

public class DeleteContainerCommand : IRequest<string>
{
    public Guid ServerId { get; set; }
    public string ContainerId { get; set; } = string.Empty;
    public bool Force { get; set; }
}
