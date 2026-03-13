using MediatR;

namespace SIM.Application.UseCases.SystemServices.Commands.StopSystemService;

public record StopSystemServiceCommand(Guid ServerId, string ServiceName) : IRequest<bool>;