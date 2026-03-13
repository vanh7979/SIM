using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.SystemServices.Commands.RestartSystemService;

public class RestartSystemServiceCommandHandler 
    : IRequestHandler<RestartSystemServiceCommand, bool>
{
    private readonly IAgentClient _agentClient;
    private readonly IReadRepository<Server> _serverRepo;

    public RestartSystemServiceCommandHandler(
        IAgentClient agentClient,
        IReadRepository<Server> serverRepo)
    {
        _agentClient = agentClient;
        _serverRepo = serverRepo;
    }

    public async Task<bool> Handle(RestartSystemServiceCommand request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.AgentUrl })
            .FirstOrDefaultAsync(ct);

        if (string.IsNullOrWhiteSpace(server?.AgentUrl))
            return false;

        return await _agentClient.RestartSystemServiceAsync(
            server.AgentUrl,
            request.ServiceName,
            ct);
    }
}