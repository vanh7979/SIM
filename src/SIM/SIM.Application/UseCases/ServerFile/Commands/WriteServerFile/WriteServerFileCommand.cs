using MediatR;

namespace SIM.Application.UseCases.ServerFile.Commands.WriteServerFile;

public record WriteServerFileCommand(Guid ServerId, string Path, string Content) : IRequest<bool>;