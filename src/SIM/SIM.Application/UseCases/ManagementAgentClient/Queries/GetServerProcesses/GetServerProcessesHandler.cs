using Common.Application.DTOs;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.ManagementAgentClient.Queries.GetServerProcesses;

public class GetServerProcessesHandler : IRequestHandler<GetServerProcessesQuery, List<ProcessDto>>
{
    private readonly IProcessAgentClient _processClient;
    private readonly IReadRepository<Server> _serverRepo;

    public GetServerProcessesHandler(IProcessAgentClient processClient, IReadRepository<Server> serverRepo)
    {
        _processClient = processClient;
        _serverRepo    = serverRepo;
    }

    public async Task<List<ProcessDto>> Handle(GetServerProcessesQuery request, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        return await _processClient.GetProcessesAsync(agentUrl, ct);
    }
}
