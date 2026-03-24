using MediatR;

namespace SIM.Application.UseCases.Containers.Commands.RestartContainer;

public class RestartContainerCommand : IRequest<bool>
{
    public Guid ServerId { get; set; }
    public string ContainerId { get; set; } = string.Empty;
}
