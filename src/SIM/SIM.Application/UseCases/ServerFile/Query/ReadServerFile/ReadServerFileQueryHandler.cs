using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.ServerFile.Query.ReadServerFile;

public class ReadServerFileQueryHandler : IRequestHandler<ReadServerFileQuery, string>
{
    private readonly IFileAgentClient _fileClient;
    private readonly IReadRepository<Server> _serverRepo;

    public ReadServerFileQueryHandler(IFileAgentClient fileClient, IReadRepository<Server> serverRepo)
    {
        _fileClient = fileClient;
        _serverRepo = serverRepo;
    }

    public async Task<string> Handle(ReadServerFileQuery request, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        return await _fileClient.ReadFileAsync(agentUrl, request.Path, ct);
    }
}
