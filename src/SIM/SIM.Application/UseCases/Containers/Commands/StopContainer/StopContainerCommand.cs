using MediatR;

namespace SIM.Application.UseCases.Containers.Commands.StopContainer;

public class StopContainerCommand : IRequest<bool>
{
    public Guid ServerId { get; set; }
    public string ContainerId { get; set; } = string.Empty;
}
