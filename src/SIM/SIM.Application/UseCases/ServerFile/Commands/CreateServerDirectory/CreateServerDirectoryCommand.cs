using MediatR;

namespace SIM.Application.UseCases.ServerFile.Commands.CreateServerDirectory;

public record CreateServerDirectoryCommand(Guid ServerId, string Path) : IRequest<bool>;