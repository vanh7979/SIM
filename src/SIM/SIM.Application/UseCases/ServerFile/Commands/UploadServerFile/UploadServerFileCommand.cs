using MediatR;

namespace SIM.Application.UseCases.ServerFile.Commands.UploadServerFile;

public record UploadServerFileCommand(
    Guid   ServerId,
    string Path,
    Stream Content,
    string FileName) : IRequest<long>;
