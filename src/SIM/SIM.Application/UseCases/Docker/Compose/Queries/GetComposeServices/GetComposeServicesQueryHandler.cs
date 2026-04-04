using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Docker.Compose.Queries.GetComposeServices;

public class GetComposeServicesQueryHandler : IRequestHandler<GetComposeServicesQuery, List<string>>
{
    private readonly IDockerComposeAgentClient _composeClient;
    private readonly IReadRepository<Server>   _serverRepo;

    public GetComposeServicesQueryHandler(
        IDockerComposeAgentClient  composeClient,
        IReadRepository<Server>    serverRepo)
    {
        _composeClient = composeClient;
        _serverRepo    = serverRepo;
    }

    public async Task<List<string>> Handle(GetComposeServicesQuery request, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        var filePath = ResolveComposeFilePath(request.FilePath);
        return await _composeClient.GetComposeServicesAsync(agentUrl, filePath, ct);
    }

    private static string ResolveComposeFilePath(string path)
    {
        var ext = Path.GetExtension(path);
        if (ext is ".yml" or ".yaml") return path;
        return path.TrimEnd('/') + "/docker-compose.yml";
    }
}
