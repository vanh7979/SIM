using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.SystemServices.Commands.StartSystemServices;

public class StartSystemServiceCommandHandler : IRequestHandler<StartSystemServiceCommand, bool>
{
    private readonly ISystemServiceAgentClient _serviceClient;
    private readonly IReadRepository<Server> _serverRepo;

    public StartSystemServiceCommandHandler(
        ISystemServiceAgentClient serviceClient,
        IReadRepository<Server> serverRepo)
    {
        _serviceClient = serviceClient;
        _serverRepo    = serverRepo;
    }

    public async Task<bool> Handle(StartSystemServiceCommand request, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct);

        if (string.IsNullOrEmpty(agentUrl))
            throw new NotFoundException(nameof(Server), request.ServerId);

        return await _serviceClient.StartSystemServiceAsync(agentUrl, request.ServiceName, ct);
    }
}
