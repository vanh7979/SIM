using MediatR;

namespace SIM.Application.UseCases.SystemServices.Commands.StartSystemServices;

public record StartSystemServiceCommand(Guid ServerId, string ServiceName) : IRequest<bool>;