using Common.Application.DTOs.Docker;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.Constants;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Docker.Compose.Commands.RunCompose;

public class RunComposeCommandHandler : IRequestHandler<RunComposeCommand, DockerComposeResultDto>
{
    private readonly IDockerComposeAgentClient  _composeClient;
    private readonly IReadRepository<Server>    _serverRepo;
    private readonly IWriteRepository<DeployHistory> _historyRepo;
    private readonly IAuditLogService           _audit;
    private readonly ICurrentUserService        _currentUser;

    public RunComposeCommandHandler(
        IDockerComposeAgentClient       composeClient,
        IReadRepository<Server>         serverRepo,
        IWriteRepository<DeployHistory> historyRepo,
        IAuditLogService                audit,
        ICurrentUserService             currentUser)
    {
        _composeClient = composeClient;
        _serverRepo    = serverRepo;
        _historyRepo   = historyRepo;
        _audit         = audit;
        _currentUser   = currentUser;
    }

    public async Task<DockerComposeResultDto> Handle(RunComposeCommand request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.AgentUrl, s.Name })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        var filePath = ResolveComposeFilePath(request.FilePath);
        var result = await _composeClient.RunComposeAsync(
            server.AgentUrl, filePath, request.ServiceName, ct);

        await _historyRepo.AddAsync(new DeployHistory
        {
            ServerId    = request.ServerId,
            FilePath    = filePath,
            ServiceName = request.ServiceName,
            ExecutedBy  = _currentUser.Username ?? "unknown",
            Success     = result.Success,
            ExitCode    = result.ExitCode,
            Stdout      = result.Stdout,
            Stderr      = result.Stderr,
            ImageName   = null, // compose manages its own image tags
        }, ct);

        await _audit.LogAsync(
            action:     AuditActions.ComposeDeploy,
            category:   AuditCategories.Docker,
            username:   _currentUser.Username ?? "unknown",
            userId:     _currentUser.UserId,
            serverId:   request.ServerId,
            serverName: server.Name,
            resource:   filePath,
            metadata:   new { filePath, serviceName = request.ServiceName, success = result.Success },
            ct:         ct);

        return result;
    }

    private static string ResolveComposeFilePath(string path)
    {
        var ext = Path.GetExtension(path);
        if (ext is ".yml" or ".yaml") return path;
        return path.TrimEnd('/') + "/docker-compose.yml";
    }
}
