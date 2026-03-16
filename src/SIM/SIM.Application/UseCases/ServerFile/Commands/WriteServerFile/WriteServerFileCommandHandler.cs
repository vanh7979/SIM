using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.ServerFile.Commands.WriteServerFile;

public class WriteServerFileCommandHandler : IRequestHandler<WriteServerFileCommand, bool>
{
    private readonly IAgentClient _agentClient;
    private readonly IReadRepository<Server> _serverRepo;

    public WriteServerFileCommandHandler(IAgentClient agentClient, IReadRepository<Server> serverRepo)
    {
        _agentClient = agentClient;
        _serverRepo = serverRepo;
    }

    public async Task<bool> Handle(WriteServerFileCommand request, CancellationToken ct)
    {
        var server = await _serverRepo.Query().Where(s => s.Id == request.ServerId && s.IsActive)
                         .Select(s => new { s.AgentUrl }).FirstOrDefaultAsync(ct)
                     ?? throw new Exception("Server not found or inactive.");

        return await _agentClient.WriteFileAsync(server.AgentUrl, request.Path, request.Content, ct);
    }
}