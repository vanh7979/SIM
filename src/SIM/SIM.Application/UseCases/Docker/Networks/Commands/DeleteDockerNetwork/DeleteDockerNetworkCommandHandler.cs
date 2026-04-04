using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.Constants;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Docker.Networks.Commands.DeleteDockerNetwork;

public class DeleteDockerNetworkCommandHandler : IRequestHandler<DeleteDockerNetworkCommand, string>
{
    private readonly IDockerNetworkAgentClient _networkClient;
    private readonly IReadRepository<Server>   _serverRepo;
    private readonly IAuditLogService          _audit;
    private readonly ICurrentUserService       _currentUser;

    public DeleteDockerNetworkCommandHandler(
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

    public async Task<string> Handle(DeleteDockerNetworkCommand request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.AgentUrl, s.Name })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        var message = await _networkClient.DeleteNetworkAsync(server.AgentUrl, request.NetworkId, ct);

        await _audit.LogAsync(
            action:     AuditActions.NetworkDelete,
            category:   AuditCategories.Docker,
            username:   _currentUser.Username ?? "unknown",
            userId:     _currentUser.UserId,
            serverId:   request.ServerId,
            serverName: server.Name,
            resource:   $"network:{request.NetworkId}",
            metadata:   new { networkId = request.NetworkId },
            ct:         ct);

        return message;
    }
}
