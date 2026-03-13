using Common.Application.DTOs;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.SystemServices.Queries.GetSystemServices;

public class GetSystemServicesQueryHandler : IRequestHandler<GetSystemServicesQuery, List<SystemServiceDto>>
{
    private readonly IAgentClient _agentClient;
    private readonly IReadRepository<Server> _serverRepo; 

    public GetSystemServicesQueryHandler(IAgentClient agentClient, IReadRepository<Server> serverRepo)
    {
        _agentClient = agentClient;
        _serverRepo = serverRepo;
    }

    public async Task<List<SystemServiceDto>> Handle(GetSystemServicesQuery request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.AgentUrl })
            .FirstOrDefaultAsync(ct);

        if (server == null || string.IsNullOrEmpty(server.AgentUrl)) 
            return new List<SystemServiceDto>();

        return await _agentClient.GetSystemServicesAsync(server.AgentUrl, ct);
    }
}