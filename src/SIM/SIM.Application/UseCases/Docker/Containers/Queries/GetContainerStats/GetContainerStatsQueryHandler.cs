using Common.Application.DTOs.Docker;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Docker.Containers.Queries.GetContainerStats;

public class GetContainerStatsQueryHandler : IRequestHandler<GetContainerStatsQuery, DockerContainerStatsDto>
{
    private readonly IContainerAgentClient   _containerClient;
    private readonly IReadRepository<Server> _serverRepo;

    public GetContainerStatsQueryHandler(
        IContainerAgentClient    containerClient,
        IReadRepository<Server>  serverRepo)
    {
        _containerClient = containerClient;
        _serverRepo      = serverRepo;
    }

    public async Task<DockerContainerStatsDto> Handle(GetContainerStatsQuery request, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        return await _containerClient.GetContainerStatsAsync(agentUrl, request.ContainerId, ct);
    }
}
