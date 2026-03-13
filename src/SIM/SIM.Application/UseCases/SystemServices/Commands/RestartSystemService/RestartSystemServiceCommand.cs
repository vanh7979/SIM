using MediatR;

namespace SIM.Application.UseCases.SystemServices.Commands.RestartSystemService;

public record RestartSystemServiceCommand(Guid ServerId, string ServiceName) : IRequest<bool>;