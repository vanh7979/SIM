using Common.Application.DTOs;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.ManagementAgentClient.Queries.GetServerProcesses;

public class GetServerProcessesHandler
    : IRequestHandler<GetServerProcessesQuery, List<ProcessDto>>
{
    private readonly IReadRepository<Server> _serverRepo;
    private readonly IManagementAgentClient _agentClient;

    public GetServerProcessesHandler(IReadRepository<Server> serverRepo, IManagementAgentClient agentClient)
    {
        _serverRepo = serverRepo;
        _agentClient = agentClient;
    }

    public async Task<List<ProcessDto>> Handle(
        GetServerProcessesQuery request,
        CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.AgentUrl })
            .FirstOrDefaultAsync(ct);

        if (server == null)
            throw new Exception("Server not found");

        return await _agentClient.GetProcessesAsync(server.AgentUrl);
    }
}