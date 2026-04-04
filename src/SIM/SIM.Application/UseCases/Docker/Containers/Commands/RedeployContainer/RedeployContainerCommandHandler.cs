using Common.Application.DTOs.Docker;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.Constants;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Docker.Containers.Commands.RedeployContainer;

public class RedeployContainerCommandHandler : IRequestHandler<RedeployContainerCommand, DockerRedeployResultDto>
{
    private readonly IContainerAgentClient          _containerClient;
    private readonly IReadRepository<Server>        _serverRepo;
    private readonly IWriteRepository<DeployHistory> _historyRepo;
    private readonly IAuditLogService               _audit;
    private readonly ICurrentUserService            _currentUser;

    public RedeployContainerCommandHandler(
        IContainerAgentClient           containerClient,
        IReadRepository<Server>         serverRepo,
        IWriteRepository<DeployHistory> historyRepo,
        IAuditLogService                audit,
        ICurrentUserService             currentUser)
    {
        _containerClient = containerClient;
        _serverRepo      = serverRepo;
        _historyRepo     = historyRepo;
        _audit           = audit;
        _currentUser     = currentUser;
    }

    public async Task<DockerRedeployResultDto> Handle(RedeployContainerCommand request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.AgentUrl, s.Name })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        var result = await _containerClient.RedeployContainerAsync(
            server.AgentUrl, request.ContainerName, request.ImageName, ct);

        var success = result.Status is "restarted" or "running";
        await _historyRepo.AddAsync(new DeployHistory
        {
            ServerId    = request.ServerId,
            FilePath    = $"container:{request.ContainerName}",
            ImageName   = request.ImageName,
            ExecutedBy  = _currentUser.Username ?? "unknown",
            Success     = success,
            ExitCode    = success ? 0 : 1,
        }, ct);

        await _audit.LogAsync(
            action:     AuditActions.ContainerRedeploy,
            category:   AuditCategories.Docker,
            username:   _currentUser.Username ?? "unknown",
            userId:     _currentUser.UserId,
            serverId:   request.ServerId,
            serverName: server.Name,
            resource:   $"container:{request.ContainerName}",
            metadata:   new { containerName = request.ContainerName, imageName = request.ImageName },
            ct:         ct);

        return result;
    }
}
