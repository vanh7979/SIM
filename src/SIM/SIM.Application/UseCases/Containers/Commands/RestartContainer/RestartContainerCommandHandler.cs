using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Containers.Commands.RestartContainer;

public class RestartContainerCommandHandler : IRequestHandler<RestartContainerCommand, bool>
{
    private readonly IContainerAgentClient _containerClient;
    private readonly IReadRepository<Server> _serverRepo;

    public RestartContainerCommandHandler(
        IContainerAgentClient containerClient,
        IReadRepository<Server> serverRepo)
    {
        _containerClient = containerClient;
        _serverRepo      = serverRepo;
    }

    public async Task<bool> Handle(RestartContainerCommand request, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct);

        if (string.IsNullOrEmpty(agentUrl))
            throw new NotFoundException(nameof(Server), request.ServerId);

        return await _containerClient.RestartContainerAsync(agentUrl, request.ContainerId, ct);
    }
}
