using MediatR;

namespace SIM.Application.UseCases.ManagementAgentClient.Commands.RestartContainer;

public record RestartContainerCommand(Guid ServerId, string ContainerId) : IRequest<bool>;