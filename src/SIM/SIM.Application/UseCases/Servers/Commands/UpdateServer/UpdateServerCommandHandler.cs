using Common.Application.Interfaces;
using MediatR;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Servers.Commands.UpdateServer;

public class UpdateServerCommandHandler : IRequestHandler<UpdateServerCommand, bool>
{
    private readonly IWriteRepository<Server> _serverWriteRepo;
    private readonly IReadRepository<Server> _serverReadRepo;

    public UpdateServerCommandHandler(IReadRepository<Server> serverReadRepo, IWriteRepository<Server> serverWriteRepo)
    {
        _serverReadRepo = serverReadRepo;
        _serverWriteRepo = serverWriteRepo;
    }

    public async Task<bool> Handle(UpdateServerCommand request, CancellationToken ct)
    {
        var server = await _serverReadRepo.GetByIdAsync(request.Id, ct);
        if (server == null)
            throw new NotFoundException(nameof(Server), request.Id);

        server.Name = request.Name;
        server.IpAddress = request.IpAddress;
        server.InternalIp = request.InternalIp;
        server.Role = request.Role;
        server.JobName = request.JobName;
        server.IsActive = request.IsActive;

        server.AgentUrl = $"http://{request.InternalIp}:{request.AgentPort}";

        _serverWriteRepo.Update(server);
        await _serverWriteRepo.SaveChangesAsync(ct);
        return true;
    }
}