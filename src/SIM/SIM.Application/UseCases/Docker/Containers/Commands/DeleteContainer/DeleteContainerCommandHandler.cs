using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.Constants;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Docker.Containers.Commands.DeleteContainer;

public class DeleteContainerCommandHandler : IRequestHandler<DeleteContainerCommand, string>
{
    private readonly IContainerAgentClient   _containerClient;
    private readonly IReadRepository<Server> _serverRepo;
    private readonly IAuditLogService        _audit;
    private readonly ICurrentUserService     _currentUser;

    public DeleteContainerCommandHandler(
        IContainerAgentClient    containerClient,
        IReadRepository<Server>  serverRepo,
        IAuditLogService         audit,
        ICurrentUserService      currentUser)
    {
        _containerClient = containerClient;
        _serverRepo      = serverRepo;
        _audit           = audit;
        _currentUser     = currentUser;
    }

    public async Task<string> Handle(DeleteContainerCommand request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.AgentUrl, s.Name })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        var message = await _containerClient.DeleteContainerAsync(
            server.AgentUrl, request.ContainerId, request.Force, ct);

        await _audit.LogAsync(
            action:     AuditActions.ContainerRemove,
            category:   AuditCategories.Container,
            username:   _currentUser.Username ?? "unknown",
            userId:     _currentUser.UserId,
            serverId:   request.ServerId,
            serverName: server.Name,
            resource:   $"container:{request.ContainerId}",
            metadata:   new { containerId = request.ContainerId, force = request.Force },
            ct:         ct);

        return message;
    }
}
