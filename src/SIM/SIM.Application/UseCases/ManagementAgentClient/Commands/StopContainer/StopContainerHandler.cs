using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.ManagementAgentClient.Commands.StopContainer;

public class StopContainerHandler : IRequestHandler<StopContainerCommand, bool>
{
    private readonly IAgentClient _agentClient;
    private readonly IReadRepository<Server> _serverRepo;

    public StopContainerHandler(IAgentClient agentClient, IReadRepository<Server> serverRepo)
    {
        _agentClient = agentClient;
        _serverRepo = serverRepo;
    }

    public async Task<bool> Handle(StopContainerCommand request, CancellationToken ct)
    {
        var url = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct);

        if (string.IsNullOrEmpty(url)) return false;

        return await _agentClient.StopContainerAsync(url, request.ContainerId, ct);
    }
}