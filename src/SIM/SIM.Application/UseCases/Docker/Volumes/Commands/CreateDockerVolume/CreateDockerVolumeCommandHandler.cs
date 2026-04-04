using Common.Application.DTOs.Docker;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.Constants;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Docker.Volumes.Commands.CreateDockerVolume;

public class CreateDockerVolumeCommandHandler : IRequestHandler<CreateDockerVolumeCommand, DockerVolumeDto>
{
    private readonly IDockerVolumeAgentClient _volumeClient;
    private readonly IReadRepository<Server>  _serverRepo;
    private readonly IAuditLogService         _audit;
    private readonly ICurrentUserService      _currentUser;

    public CreateDockerVolumeCommandHandler(
        IDockerVolumeAgentClient  volumeClient,
        IReadRepository<Server>   serverRepo,
        IAuditLogService          audit,
        ICurrentUserService       currentUser)
    {
        _volumeClient = volumeClient;
        _serverRepo   = serverRepo;
        _audit        = audit;
        _currentUser  = currentUser;
    }

    public async Task<DockerVolumeDto> Handle(CreateDockerVolumeCommand request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.AgentUrl, s.Name })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        var result = await _volumeClient.CreateVolumeAsync(server.AgentUrl, request.Name, ct);

        await _audit.LogAsync(
            action:     AuditActions.VolumeCreate,
            category:   AuditCategories.Docker,
            username:   _currentUser.Username ?? "unknown",
            userId:     _currentUser.UserId,
            serverId:   request.ServerId,
            serverName: server.Name,
            resource:   $"volume:{request.Name}",
            metadata:   new { volumeName = request.Name },
            ct:         ct);

        return result;
    }
}
