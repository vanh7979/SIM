using Common.Application.Interfaces;
using MediatR;
using SIM.Application.Constants;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.ServerFile.Commands.CreateServerDirectory;

public class CreateServerDirectoryCommandHandler : IRequestHandler<CreateServerDirectoryCommand, bool>
{
    private readonly IFileAgentClient        _fileClient;
    private readonly IReadRepository<Server> _serverRepo;
    private readonly IAuditLogService        _audit;
    private readonly ICurrentUserService     _currentUser;

    public CreateServerDirectoryCommandHandler(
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

    public async Task<bool> Handle(CreateServerDirectoryCommand request, CancellationToken ct)
    {
        var servers = await _serverRepo.SelectAsync(
            q => q.Where(s => s.Id == request.ServerId && s.IsActive)
                  .Select(s => new { s.AgentUrl, s.Name }),
            ct);

        var server = servers.FirstOrDefault()
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        var result = await _fileClient.CreateDirectoryAsync(server.AgentUrl, request.Path, ct);

        if (result)
        {
            await _audit.LogAsync(
                action:     AuditActions.FileMkdir,
                category:   AuditCategories.File,
                username:   _currentUser.Username ?? "unknown",
                userId:     _currentUser.UserId,
                serverId:   request.ServerId,
                serverName: server.Name,
                resource:   $"dir:{request.Path}",
                ct:         ct);
        }

        return result;
    }
}
