using Common.Application.DTOs;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.ServerFile.Query.GetServerFiles;

public class GetServerFilesQueryHandler : IRequestHandler<GetServerFilesQuery, List<FileItemDto>>
{
    private readonly IFileAgentClient _fileClient;
    private readonly IReadRepository<Server> _serverRepo;

    public GetServerFilesQueryHandler(IFileAgentClient fileClient, IReadRepository<Server> serverRepo)
    {
        _fileClient = fileClient;
        _serverRepo = serverRepo;
    }

    public async Task<List<FileItemDto>> Handle(GetServerFilesQuery request, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        return await _fileClient.GetFilesAsync(agentUrl, request.Path, ct);
    }
}
