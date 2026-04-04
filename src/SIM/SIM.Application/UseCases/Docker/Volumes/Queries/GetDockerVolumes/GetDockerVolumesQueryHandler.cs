using Common.Application.DTOs.Docker;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Docker.Volumes.Queries.GetDockerVolumes;

public class GetDockerVolumesQueryHandler : IRequestHandler<GetDockerVolumesQuery, List<DockerVolumeDto>>
{
    private readonly IDockerVolumeAgentClient _volumeClient;
    private readonly IReadRepository<Server>  _serverRepo;

    public GetDockerVolumesQueryHandler(
        IDockerVolumeAgentClient  volumeClient,
        IReadRepository<Server>   serverRepo)
    {
        _volumeClient = volumeClient;
        _serverRepo   = serverRepo;
    }

    public async Task<List<DockerVolumeDto>> Handle(GetDockerVolumesQuery request, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        return await _volumeClient.GetVolumesAsync(agentUrl, ct);
    }
}
