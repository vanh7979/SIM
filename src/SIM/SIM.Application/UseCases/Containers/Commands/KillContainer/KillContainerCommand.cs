using MediatR;

namespace SIM.Application.UseCases.Containers.Commands.KillContainer;

public class KillContainerCommand : IRequest<bool>
{
    public Guid ServerId { get; set; }
    public string ContainerId { get; set; } = string.Empty;
}