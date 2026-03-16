using MediatR;

namespace SIM.Application.UseCases.ServerFile.Commands.DeleteServerItem;

public record DeleteServerItemCommand(Guid ServerId, string Path) : IRequest<bool>;