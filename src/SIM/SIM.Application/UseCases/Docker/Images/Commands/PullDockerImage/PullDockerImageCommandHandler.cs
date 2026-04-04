using Common.Application.DTOs.Docker;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.Constants;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Docker.Images.Commands.PullDockerImage;

public class PullDockerImageCommandHandler : IRequestHandler<PullDockerImageCommand, DockerPulledImageDto>
{
    private readonly IDockerImageAgentClient _imageClient;
    private readonly IReadRepository<Server> _serverRepo;
    private readonly IAuditLogService        _audit;
    private readonly ICurrentUserService     _currentUser;

    public PullDockerImageCommandHandler(
        IDockerImageAgentClient  imageClient,
        IReadRepository<Server>  serverRepo,
        IAuditLogService         audit,
        ICurrentUserService      currentUser)
    {
        _imageClient = imageClient;
        _serverRepo  = serverRepo;
        _audit       = audit;
        _currentUser = currentUser;
    }

    public async Task<DockerPulledImageDto> Handle(PullDockerImageCommand request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.AgentUrl, s.Name })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        var result = await _imageClient.PullImageAsync(server.AgentUrl, request.ImageName, ct);

        await _audit.LogAsync(
            action:     AuditActions.ImagePull,
            category:   AuditCategories.Docker,
            username:   _currentUser.Username ?? "unknown",
            userId:     _currentUser.UserId,
            serverId:   request.ServerId,
            serverName: server.Name,
            resource:   $"image:{request.ImageName}",
            metadata:   new { imageName = request.ImageName },
            ct:         ct);

        return result;
    }
}
