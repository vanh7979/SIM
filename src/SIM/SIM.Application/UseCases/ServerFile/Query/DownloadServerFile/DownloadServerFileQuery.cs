using MediatR;

namespace SIM.Application.UseCases.ServerFile.Query.DownloadServerFile;

public record DownloadServerFileQuery(Guid ServerId, string Path) : IRequest<Stream>;
