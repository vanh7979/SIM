using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Containers.Commands.StopContainer;

public class StopContainerCommandHandler : IRequestHandler<StopContainerCommand, bool>
{
    private readonly IContainerAgentClient _containerClient;
    private readonly IReadRepository<Server> _serverRepo;

    public StopContainerCommandHandler(
        IContainerAgentClient containerClient,
        IReadRepository<Server> serverRepo)
    {
        _containerClient = containerClient;
        _serverRepo      = serverRepo;
    }

    public async Task<bool> Handle(StopContainerCommand request, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct);

        if (string.IsNullOrEmpty(agentUrl))
            throw new NotFoundException(nameof(Server), request.ServerId);

        return await _containerClient.StopContainerAsync(agentUrl, request.ContainerId, ct);
    }
}
