using Common.Application.DTOs.Docker;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Docker.Networks.Queries.GetDockerNetworks;

public class GetDockerNetworksQueryHandler : IRequestHandler<GetDockerNetworksQuery, List<DockerNetworkDto>>
{
    private readonly IDockerNetworkAgentClient _networkClient;
    private readonly IReadRepository<Server>   _serverRepo;

    public GetDockerNetworksQueryHandler(
        IDockerNetworkAgentClient  networkClient,
        IReadRepository<Server>    serverRepo)
    {
        _networkClient = networkClient;
        _serverRepo    = serverRepo;
    }

    public async Task<List<DockerNetworkDto>> Handle(GetDockerNetworksQuery request, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        return await _networkClient.GetNetworksAsync(agentUrl, ct);
    }
}
