using Common.Application.Interfaces;
using MediatR;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Servers.Commands.DeleteServer;

public class DeleteServerCommandHandler : IRequestHandler<DeleteServerCommand, bool>
{
    private readonly IReadRepository<Server> _serverReadRepo;
    private readonly IWriteRepository<Server> _serverWriteRepo;
    
    public DeleteServerCommandHandler(
        IReadRepository<Server>  serverReadRepo,
        IWriteRepository<Server> serverWriteRepo)
    {
        _serverReadRepo  = serverReadRepo;
        _serverWriteRepo = serverWriteRepo;
    }

    public async Task<bool> Handle(DeleteServerCommand request, CancellationToken ct)
    {
        var server = await _serverReadRepo.GetByIdAsync(request.Id, ct)
            ?? throw new NotFoundException(nameof(Server), request.Id);

        _serverWriteRepo.Remove(server);
        await _serverWriteRepo.SaveChangesAsync(ct);
        return true;
    }
}