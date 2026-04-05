using Common.Application.Interfaces;
using MediatR;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Servers.Commands.UpdateServer;

public class UpdateServerCommandHandler : IRequestHandler<UpdateServerCommand, bool>
{
    private readonly IServerRepository _serverRepo;
    private readonly IWriteRepository<Server> _serverWriteRepo;
    private readonly IWriteRepository<ServerAssignment> _assignmentWriteRepo;

    public UpdateServerCommandHandler(
        IServerRepository serverRepo,
        IWriteRepository<Server> serverWriteRepo,
        IWriteRepository<ServerAssignment> assignmentWriteRepo)
    {
        _serverRepo          = serverRepo;
        _serverWriteRepo     = serverWriteRepo;
        _assignmentWriteRepo = assignmentWriteRepo;
    }

    public async Task<bool> Handle(UpdateServerCommand request, CancellationToken ct)
    {
        var server = await _serverRepo.GetWithAssignmentsAsync(request.Id, ct);
        if (server == null)
            throw new NotFoundException(nameof(Server), request.Id);

        server.Name       = request.Name;
        server.IpAddress  = request.IpAddress;
        server.InternalIp = request.InternalIp;
        server.Role       = request.Role;
        server.JobName    = request.JobName;
        server.IsActive   = request.IsActive;
        server.AgentPort  = request.AgentPort;
        server.AgentUrl   = $"http://{request.InternalIp}:{request.AgentPort}";

        // Sync assignments
        var existingUserIds = server.Assignments.Select(a => a.UserId).ToHashSet();
        var requestedUserIds = request.AssignedUserIds.ToHashSet();

        foreach (var assignment in server.Assignments.Where(a => !requestedUserIds.Contains(a.UserId)).ToList())
            _assignmentWriteRepo.Remove(assignment);

        foreach (var userId in requestedUserIds.Where(uid => !existingUserIds.Contains(uid)))
            await _assignmentWriteRepo.AddAsync(new ServerAssignment
            {
                Id       = Guid.NewGuid(),
                ServerId = server.Id,
                UserId   = userId,
            }, ct);

        _serverWriteRepo.Update(server);
        await _serverWriteRepo.SaveChangesAsync(ct);
        return true;
    }
}
