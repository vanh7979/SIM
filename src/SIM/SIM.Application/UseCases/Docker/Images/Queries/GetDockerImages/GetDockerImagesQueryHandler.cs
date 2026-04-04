using Common.Application.DTOs.Docker;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Docker.Images.Queries.GetDockerImages;

public class GetDockerImagesQueryHandler : IRequestHandler<GetDockerImagesQuery, List<DockerImageDto>>
{
    private readonly IDockerImageAgentClient _imageClient;
    private readonly IReadRepository<Server> _serverRepo;

    public GetDockerImagesQueryHandler(
        IDockerImageAgentClient  imageClient,
        IReadRepository<Server>  serverRepo)
    {
        _imageClient = imageClient;
        _serverRepo  = serverRepo;
    }

    public async Task<List<DockerImageDto>> Handle(GetDockerImagesQuery request, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        try
        {
            return await _imageClient.GetImagesAsync(agentUrl, ct);
        }
        catch (HttpRequestException ex) when (ex.StatusCode == System.Net.HttpStatusCode.ServiceUnavailable)
        {
            throw new InvalidOperationException("Agent is running but Docker service on that server is unavailable.");
        }
        catch (Exception ex)
        {
            throw new InvalidOperationException($"Cannot connect to Agent at {agentUrl}. Error: {ex.Message}");
        }
    }
}
