using Common.Application.Interfaces;
using MediatR;
using SIM.Application.Constants;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.ServerFile.Commands.UploadServerFile;

public class UploadServerFileCommandHandler : IRequestHandler<UploadServerFileCommand, long>
{
    private readonly IFileAgentClient        _fileClient;
    private readonly IReadRepository<Server> _serverRepo;
    private readonly IAuditLogService        _audit;
    private readonly ICurrentUserService     _currentUser;

    public UploadServerFileCommandHandler(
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

    public async Task<long> Handle(UploadServerFileCommand request, CancellationToken ct)
    {
        var server = await _serverRepo.SelectAsync(
            q => q.Where(s => s.Id == request.ServerId && s.IsActive)
                  .Select(s => new { s.AgentUrl, s.Name }),
            ct);

        var target = server.FirstOrDefault()
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        var size = await _fileClient.UploadFileAsync(
            target.AgentUrl, request.Path, request.Content, request.FileName, ct);

        await _audit.LogAsync(
            action:     AuditActions.FileUpload,
            category:   AuditCategories.File,
            username:   _currentUser.Username ?? "unknown",
            userId:     _currentUser.UserId,
            serverId:   request.ServerId,
            serverName: target.Name,
            resource:   $"file:{request.Path}",
            metadata:   new { fileName = request.FileName, size },
            ct:         ct);

        return size;
    }
}
