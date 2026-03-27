using Common.Application.Interfaces;
using MediatR;
using SIM.Application.Constants;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Containers.Commands.RestartContainer;

public class RestartContainerCommandHandler : IRequestHandler<RestartContainerCommand, bool>
{
    private readonly IContainerAgentClient  _containerClient;
    private readonly IReadRepository<Server> _serverRepo;
    private readonly IAuditLogService        _audit;
    private readonly ICurrentUserService     _currentUser;

    public RestartContainerCommandHandler(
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

    public async Task<bool> Handle(RestartContainerCommand request, CancellationToken ct)
    {
        var servers = await _serverRepo.SelectAsync(
            q => q.Where(s => s.Id == request.ServerId && s.IsActive)
                  .Select(s => new { s.AgentUrl, s.Name }),
            ct);

        var server = servers.FirstOrDefault()
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        var result = await _containerClient.RestartContainerAsync(server.AgentUrl, request.ContainerId, ct);

        if (result)
        {
            await _audit.LogAsync(
                action:     AuditActions.ContainerRestart,
                category:   AuditCategories.Container,
                username:   _currentUser.Username ?? "unknown",
                userId:     _currentUser.UserId,
                serverId:   request.ServerId,
                serverName: server.Name,
                resource:   $"container:{request.ContainerId}",
                metadata:   new { containerId = request.ContainerId },
                ct:         ct);
        }

        return result;
    }
}
