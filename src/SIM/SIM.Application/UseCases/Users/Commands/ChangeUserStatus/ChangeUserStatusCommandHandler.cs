using Common.Application.Interfaces;
using MediatR;
using SIM.Application.Constants;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Users.Commands.ChangeUserStatus;

public class ChangeUserStatusCommandHandler : IRequestHandler<ChangeUserStatusCommand, bool>
{
    private readonly IReadRepository<User>  _readRepo;
    private readonly IWriteRepository<User> _writeRepo;
    private readonly IAuditLogService       _audit;
    private readonly ICurrentUserService    _currentUser;

    public ChangeUserStatusCommandHandler(
        IReadRepository<User>  readRepo,
        IWriteRepository<User> writeRepo,
        IAuditLogService       audit,
        ICurrentUserService    currentUser)
    {
        _readRepo    = readRepo;
        _writeRepo   = writeRepo;
        _audit       = audit;
        _currentUser = currentUser;
    }

    public async Task<bool> Handle(ChangeUserStatusCommand request, CancellationToken ct)
    {
        var user = await _readRepo.FindAsync(u => u.Id == request.Id, ct)
            ?? throw new NotFoundException(nameof(User), request.Id);

        user.IsActive = request.IsActive;
        _writeRepo.Update(user);
        await _writeRepo.SaveChangesAsync(ct);

        await _audit.LogAsync(
            action:   AuditActions.UserStatusChange,
            category: AuditCategories.User,
            username: _currentUser.Username ?? "admin",
            userId:   _currentUser.UserId,
            metadata: new
            {
                targetUserId   = user.Id,
                targetUsername = user.Username,
                isActive       = request.IsActive,
            },
            ct: ct);

        return true;
    }
}
