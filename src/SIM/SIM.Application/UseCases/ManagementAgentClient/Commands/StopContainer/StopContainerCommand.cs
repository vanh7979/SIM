using MediatR;

namespace SIM.Application.UseCases.ManagementAgentClient.Commands.StopContainer;

public record StopContainerCommand(Guid ServerId, string ContainerId) : IRequest<bool>;