using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.Constants;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.ManagementAgentClient.Commands.KillProcess;

public class KillProcessCommandHandler : IRequestHandler<KillProcessCommand>
{
    private readonly IProcessAgentClient    _processClient;
    private readonly IReadRepository<Server> _serverRepo;
    private readonly IAuditLogService        _audit;
    private readonly ICurrentUserService     _currentUser;

    public KillProcessCommandHandler(
        IProcessAgentClient     processClient,
        IReadRepository<Server> serverRepo,
        IAuditLogService        audit,
        ICurrentUserService     currentUser)
    {
        _processClient = processClient;
        _serverRepo    = serverRepo;
        _audit         = audit;
        _currentUser   = currentUser;
    }

    public async Task Handle(KillProcessCommand request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.AgentUrl, s.Name })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        await _processClient.KillProcessAsync(server.AgentUrl, request.Pid, ct);

        await _audit.LogAsync(
            action:     AuditActions.ProcessKill,
            category:   AuditCategories.Server,
            username:   _currentUser.Username ?? "system",
            userId:     _currentUser.UserId,
            serverId:   request.ServerId,
            serverName: server.Name,
            resource:   $"PID:{request.Pid}",
            metadata:   new { pid = request.Pid },
            ct:         ct);
    }
}
