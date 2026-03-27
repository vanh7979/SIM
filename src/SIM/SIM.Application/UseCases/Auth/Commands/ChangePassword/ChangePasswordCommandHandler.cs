using Common.Application.Interfaces;
using MediatR;
using SIM.Application.Constants;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Auth.Commands.ChangePassword;

public class ChangePasswordCommandHandler : IRequestHandler<ChangePasswordCommand, bool>
{
    private readonly IReadRepository<User>  _readRepo;
    private readonly IWriteRepository<User> _writeRepo;
    private readonly IPasswordHasher        _hasher;
    private readonly IAuditLogService       _audit;
    private readonly ICurrentUserService    _currentUser;

    public ChangePasswordCommandHandler(
        IReadRepository<User>  readRepo,
        IWriteRepository<User> writeRepo,
        IPasswordHasher        hasher,
        IAuditLogService       audit,
        ICurrentUserService    currentUser)
    {
        _readRepo    = readRepo;
        _writeRepo   = writeRepo;
        _hasher      = hasher;
        _audit       = audit;
        _currentUser = currentUser;
    }

    public async Task<bool> Handle(ChangePasswordCommand request, CancellationToken ct)
    {
        var user = await _readRepo.FindAsync(u => u.Id == request.UserId, ct)
            ?? throw new NotFoundException(nameof(User), request.UserId);

        if (!_hasher.Verify(request.OldPassword, user.PasswordHash))
            throw new InvalidOperationException("Current password is incorrect.");

        if (request.NewPassword.Length < 6)
            throw new InvalidOperationException("New password must be at least 6 characters.");

        user.PasswordHash = _hasher.Hash(request.NewPassword);
        _writeRepo.Update(user);
        await _writeRepo.SaveChangesAsync(ct);

        await _audit.LogAsync(
            action:    AuditActions.PasswordChanged,
            category:  AuditCategories.Auth,
            username:  user.Username,
            userId:    user.Id,
            ipAddress: _currentUser.IpAddress,
            ct:        ct);

        return true;
    }
}
