using Common.Application.Interfaces;
using MediatR;
using SIM.Application.Constants;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.SystemServices.Commands.StartSystemServices;

public class StartSystemServiceCommandHandler : IRequestHandler<StartSystemServiceCommand, bool>
{
    private readonly ISystemServiceAgentClient _serviceClient;
    private readonly IReadRepository<Server>   _serverRepo;
    private readonly IAuditLogService          _audit;
    private readonly ICurrentUserService       _currentUser;

    public StartSystemServiceCommandHandler(
        ISystemServiceAgentClient serviceClient,
        IReadRepository<Server>   serverRepo,
        IAuditLogService          audit,
        ICurrentUserService       currentUser)
    {
        _serviceClient = serviceClient;
        _serverRepo    = serverRepo;
        _audit         = audit;
        _currentUser   = currentUser;
    }

    public async Task<bool> Handle(StartSystemServiceCommand request, CancellationToken ct)
    {
        var servers = await _serverRepo.SelectAsync(
            q => q.Where(s => s.Id == request.ServerId && s.IsActive)
                  .Select(s => new { s.AgentUrl, s.Name }),
            ct);

        var server = servers.FirstOrDefault()
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        var result = await _serviceClient.StartSystemServiceAsync(server.AgentUrl, request.ServiceName, ct);

        if (result)
        {
            await _audit.LogAsync(
                action:     AuditActions.ServiceStart,
                category:   AuditCategories.Service,
                username:   _currentUser.Username ?? "unknown",
                userId:     _currentUser.UserId,
                serverId:   request.ServerId,
                serverName: server.Name,
                resource:   $"service:{request.ServiceName}",
                ct:         ct);
        }

        return result;
    }
}
