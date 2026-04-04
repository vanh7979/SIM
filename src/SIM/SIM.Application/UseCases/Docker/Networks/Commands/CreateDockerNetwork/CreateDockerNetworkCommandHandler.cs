using Common.Application.DTOs.Docker;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.Constants;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Docker.Networks.Commands.CreateDockerNetwork;

public class CreateDockerNetworkCommandHandler : IRequestHandler<CreateDockerNetworkCommand, DockerNetworkDto>
{
    private readonly IDockerNetworkAgentClient _networkClient;
    private readonly IReadRepository<Server>   _serverRepo;
    private readonly IAuditLogService          _audit;
    private readonly ICurrentUserService       _currentUser;

    public CreateDockerNetworkCommandHandler(
        IDockerNetworkAgentClient  networkClient,
        IReadRepository<Server>    serverRepo,
        IAuditLogService           audit,
        ICurrentUserService        currentUser)
    {
        _networkClient = networkClient;
        _serverRepo    = serverRepo;
        _audit         = audit;
        _currentUser   = currentUser;
    }

    public async Task<DockerNetworkDto> Handle(CreateDockerNetworkCommand request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.AgentUrl, s.Name })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        var result = await _networkClient.CreateNetworkAsync(server.AgentUrl, request.Name, request.Driver, ct);

        await _audit.LogAsync(
            action:     AuditActions.NetworkCreate,
            category:   AuditCategories.Docker,
            username:   _currentUser.Username ?? "unknown",
            userId:     _currentUser.UserId,
            serverId:   request.ServerId,
            serverName: server.Name,
            resource:   $"network:{request.Name}",
            metadata:   new { networkName = request.Name, driver = request.Driver },
            ct:         ct);

        return result;
    }
}
