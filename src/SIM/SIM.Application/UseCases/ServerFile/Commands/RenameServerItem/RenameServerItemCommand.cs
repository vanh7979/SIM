using MediatR;

namespace SIM.Application.UseCases.ServerFile.Commands.RenameServerItem;

public record RenameServerItemCommand(Guid ServerId, string Path, string NewName) : IRequest<bool>;