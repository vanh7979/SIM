using Common.Application.Interfaces;
using MediatR;
using SIM.Application.Constants;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.ServerFile.Commands.RenameServerItem;

public class RenameServerItemCommandHandler : IRequestHandler<RenameServerItemCommand, bool>
{
    private readonly IFileAgentClient        _fileClient;
    private readonly IReadRepository<Server> _serverRepo;
    private readonly IAuditLogService        _audit;
    private readonly ICurrentUserService     _currentUser;

    public RenameServerItemCommandHandler(
        IFileAgentClient        fileClient,
        IReadRepository<Server> serverRepo,
        IAuditLogService        audit,
        ICurrentUserService     currentUser)
    {
        _fileClient  = fileClient;
        _serverRepo  = serverRepo;
        _audit       = audit;
        _currentUser = currentUser;
    }

    public async Task<bool> Handle(RenameServerItemCommand request, CancellationToken ct)
    {
        var servers = await _serverRepo.SelectAsync(
            q => q.Where(s => s.Id == request.ServerId && s.IsActive)
                  .Select(s => new { s.AgentUrl, s.Name }),
            ct);

        var server = servers.FirstOrDefault()
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        var result = await _fileClient.RenameItemAsync(server.AgentUrl, request.Path, request.NewName, ct);

        if (result)
        {
            await _audit.LogAsync(
                action:     AuditActions.FileRename,
                category:   AuditCategories.File,
                username:   _currentUser.Username ?? "unknown",
                userId:     _currentUser.UserId,
                serverId:   request.ServerId,
                serverName: server.Name,
                resource:   $"file:{request.Path}",
                metadata:   new { oldPath = request.Path, newName = request.NewName },
                ct:         ct);
        }

        return result;
    }
}
