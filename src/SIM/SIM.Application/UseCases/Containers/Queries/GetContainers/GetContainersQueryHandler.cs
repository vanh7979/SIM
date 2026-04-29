using Common.Application.DTOs;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Containers.Queries.GetContainers;

public class GetContainersQueryHandler : IRequestHandler<GetContainersQuery, List<ContainerDto>>
{
    private readonly IContainerAgentClient _containerClient;
    private readonly IReadRepository<Server> _serverRepo;

    public GetContainersQueryHandler(
        IContainerAgentClient containerClient,
        IReadRepository<Server> serverRepo)
    {
        _containerClient = containerClient;
        _serverRepo      = serverRepo;
    }

    public async Task<List<ContainerDto>> Handle(GetContainersQuery request, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct);

        if (string.IsNullOrEmpty(agentUrl))
            throw new NotFoundException(nameof(Server), request.ServerId);

        try
        {
            return await _containerClient.GetContainersWithStatsAsync(agentUrl, ct);
        }
        catch (HttpRequestException ex) when (ex.StatusCode == System.Net.HttpStatusCode.ServiceUnavailable)
        {
            throw new InvalidOperationException(
                "Agent is running but Docker service on that server is unavailable.");
        }
        catch (Exception ex)
        {
            throw new InvalidOperationException(
                $"Cannot connect to Agent at {agentUrl}. Error: {ex.Message}");
        }
    }
}
