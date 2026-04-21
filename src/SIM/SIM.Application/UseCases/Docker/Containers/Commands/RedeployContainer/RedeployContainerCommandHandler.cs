using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.Interfaces;
using SIM.Application.Models;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Docker.Containers.Commands.RedeployContainer;

public class RedeployContainerCommandHandler : IRequestHandler<RedeployContainerCommand, Guid>
{
    private readonly IReadRepository<Server> _serverRepo;
    private readonly IRedeployJobQueue       _queue;
    private readonly IJobStore               _store;
    private readonly ICurrentUserService     _currentUser;

    public RedeployContainerCommandHandler(
        IReadRepository<Server> serverRepo,
        IRedeployJobQueue       queue,
        IJobStore               store,
        ICurrentUserService     currentUser)
    {
        _serverRepo  = serverRepo;
        _queue       = queue;
        _store       = store;
        _currentUser = currentUser;
    }

    public async Task<Guid> Handle(RedeployContainerCommand request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => new { s.AgentUrl, s.Name })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        var job = new AgentJob(
            JobId:            Guid.NewGuid(),
            ServerId:         request.ServerId,
            AgentUrl:         server.AgentUrl,
            ServerName:       server.Name,
            ContainerName:    request.ContainerName,
            ImageName:        request.ImageName,
            CreatedAt:        DateTime.UtcNow,
            ExecutedBy:       _currentUser.Username ?? "unknown",
            ExecutedByUserId: _currentUser.UserId);

        if (!_queue.TryEnqueue(job))
            throw new InvalidOperationException("Redeploy queue is full. Please try again later.");

        _store.Set(job.JobId, new JobResult("pending", null, null));

        return job.JobId;
    }
}
