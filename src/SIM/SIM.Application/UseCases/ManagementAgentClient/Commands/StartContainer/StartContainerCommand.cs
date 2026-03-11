using MediatR;

namespace SIM.Application.UseCases.ManagementAgentClient.Commands.StartContainer;

public record StartContainerCommand(Guid ServerId, string ContainerId) : IRequest<bool>;