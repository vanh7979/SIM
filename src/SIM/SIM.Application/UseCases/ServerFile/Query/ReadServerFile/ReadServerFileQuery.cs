using MediatR;

namespace SIM.Application.UseCases.ServerFile.Query.ReadServerFile;

public record ReadServerFileQuery(Guid ServerId, string Path) : IRequest<string>;