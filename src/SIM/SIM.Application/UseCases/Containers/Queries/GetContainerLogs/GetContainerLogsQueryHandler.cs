using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Containers.Queries.GetContainerLogs;

public class GetContainerLogsQueryHandler : IRequestHandler<GetContainerLogsQuery, string>
{
    private readonly IContainerAgentClient _containerClient;
    private readonly IReadRepository<Server> _serverRepo;

    public GetContainerLogsQueryHandler(
        IContainerAgentClient containerClient,
        IReadRepository<Server> serverRepo)
    {
        _containerClient = containerClient;
        _serverRepo      = serverRepo;
    }

    public async Task<string> Handle(GetContainerLogsQuery request, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct);

        if (string.IsNullOrEmpty(agentUrl))
            throw new NotFoundException(nameof(Server), request.ServerId);

        return await _containerClient.GetContainerLogsAsync(
            agentUrl, request.ContainerId, request.Tail, ct);
    }
}
