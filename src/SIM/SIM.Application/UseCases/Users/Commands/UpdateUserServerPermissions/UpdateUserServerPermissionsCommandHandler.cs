using Common.Application.Interfaces;
using MediatR;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.Users.Commands.UpdateUserServerPermissions;

public class UpdateUserServerPermissionsCommandHandler : IRequestHandler<UpdateUserServerPermissionsCommand>
{
    private readonly IReadRepository<UserServerPermission>  _readRepo;
    private readonly IWriteRepository<UserServerPermission> _writeRepo;
    private readonly IUnitOfWork                            _uow;

    public UpdateUserServerPermissionsCommandHandler(
        IReadRepository<UserServerPermission>  readRepo,
        IWriteRepository<UserServerPermission> writeRepo,
        IUnitOfWork                            uow)
    {
        _readRepo  = readRepo;
        _writeRepo = writeRepo;
        _uow       = uow;
    }

    public async Task Handle(UpdateUserServerPermissionsCommand request, CancellationToken ct)
    {
        var existing = await _readRepo.SelectAsync(
            q => q.Where(p => p.UserId == request.UserId),
            ct);

        foreach (var old in existing)
            _writeRepo.Remove(old);

        var incoming = request.ServerIds
            .Distinct()
            .Select(sid => new UserServerPermission
            {
                UserId   = request.UserId,
                ServerId = sid,
            });

        foreach (var p in incoming)
            await _writeRepo.AddAsync(p, ct);

        await _uow.SaveChangesAsync(ct);
    }
}
