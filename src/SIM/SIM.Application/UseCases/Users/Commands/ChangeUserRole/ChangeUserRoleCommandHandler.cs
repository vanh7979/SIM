using Common.Application.Interfaces;
using MediatR;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Users.Commands.ChangeUserRole;

public class ChangeUserRoleCommandHandler : IRequestHandler<ChangeUserRoleCommand, bool>
{
    private readonly IReadRepository<User>  _readRepo;
    private readonly IWriteRepository<User> _writeRepo;

    public ChangeUserRoleCommandHandler(
        IReadRepository<User>  readRepo,
        IWriteRepository<User> writeRepo)
    {
        _readRepo  = readRepo;
        _writeRepo = writeRepo;
    }

    public async Task<bool> Handle(ChangeUserRoleCommand request, CancellationToken ct)
    {
        var user = await _readRepo.FindAsync(u => u.Id == request.Id, ct)
            ?? throw new NotFoundException(nameof(User), request.Id);

        user.Role = request.NewRole;
        _writeRepo.Update(user);
        await _writeRepo.SaveChangesAsync(ct);
        return true;
    }
}
