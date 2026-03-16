using Common.Application.DTOs;
using MediatR;

namespace SIM.Application.UseCases.ServerFile.Query.GetServerFiles;

public record GetServerFilesQuery(Guid ServerId, string Path) : IRequest<List<FileItemDto>>;