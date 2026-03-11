using Common.Application.DTOs;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.ManagementAgentClient.Queries.GetContainers;

public class GetServerContainersHandler : IRequestHandler<GetServerContainersQuery, List<ContainerDto>>
{
    private readonly IReadRepository<Server> _serverRepo;
    private readonly IAgentClient _agentClient;

    public GetServerContainersHandler(IReadRepository<Server> serverRepo, IAgentClient agentClient)
    {
        _serverRepo = serverRepo;
        _agentClient = agentClient;
    }

    public async Task<List<ContainerDto>> Handle(GetServerContainersQuery request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.AgentUrl })
            .FirstOrDefaultAsync(ct);

        if (server == null)
            throw new Exception("Server not found or inactive");
        
        Console.WriteLine($"[DEBUG] Calling Agent URL: {server.AgentUrl}/api/internal/docker/containers");
        try 
        {
            return await _agentClient.GetContainersAsync(server.AgentUrl, ct);
        }
        catch (HttpRequestException ex) when (ex.StatusCode == System.Net.HttpStatusCode.ServiceUnavailable)
        {
            throw new Exception("Agent is running but Docker Service on that server is unavailable.");
        }
        catch (Exception ex)
        {
            throw new Exception($"Cannot connect to Agent at {server.AgentUrl}. Error: {ex.Message}");
        }
    }
}