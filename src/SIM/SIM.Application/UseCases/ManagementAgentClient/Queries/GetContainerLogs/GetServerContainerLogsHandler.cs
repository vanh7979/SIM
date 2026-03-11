using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.ManagementAgentClient.Queries.GetContainerLogs;

public class GetServerContainerLogsHandler : IRequestHandler<GetServerContainerLogsQuery, string>
{
    private readonly IReadRepository<Server> _serverRepo;
    private readonly IAgentClient _agentClient;

    public GetServerContainerLogsHandler(IReadRepository<Server> serverRepo, IAgentClient agentClient)
    {
        _serverRepo = serverRepo;
        _agentClient = agentClient;
    }

    public async Task<string> Handle(GetServerContainerLogsQuery request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.AgentUrl })
            .FirstOrDefaultAsync(ct);

        if (server == null)
            throw new Exception("Server not found or inactive");

        return await _agentClient.GetContainerLogsAsync(server.AgentUrl, request.ContainerId, request.Tail, ct);
    }
}