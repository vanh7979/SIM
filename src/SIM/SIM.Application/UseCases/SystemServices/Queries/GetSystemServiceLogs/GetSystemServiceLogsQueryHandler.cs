using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.SystemServices.Queries.GetSystemServiceLogs;

public class GetSystemServiceLogsQueryHandler : IRequestHandler<GetSystemServiceLogsQuery, string>
{
    private readonly IAgentClient _agentClient;
    private readonly IReadRepository<Server> _serverRepo;

    public GetSystemServiceLogsQueryHandler(IAgentClient agentClient, IReadRepository<Server> serverRepo)
    {
        _agentClient = agentClient;
        _serverRepo = serverRepo;
    }

    public async Task<string> Handle(GetSystemServiceLogsQuery request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.AgentUrl })
            .FirstOrDefaultAsync(ct);

        if (server == null || string.IsNullOrEmpty(server.AgentUrl)) return "Server not found or inactive.";

        return await _agentClient.GetSystemServiceLogsAsync(server.AgentUrl, request.ServiceName, request.Tail, ct);
    }
}