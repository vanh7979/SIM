using MediatR;

namespace SIM.Application.UseCases.Containers.Commands.StartContainer;

public class StartContainerCommand : IRequest<bool>
{
    public Guid ServerId { get; set; }
    public string ContainerId { get; set; } = string.Empty;
}
