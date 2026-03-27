using Common.Application.Interfaces;
using MediatR;
using SIM.Application.Constants;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Auth.Commands.ResetPassword;

public class ResetPasswordCommandHandler : IRequestHandler<ResetPasswordCommand, bool>
{
    private readonly IReadRepository<User>  _readRepo;
    private readonly IWriteRepository<User> _writeRepo;
    private readonly IPasswordHasher        _hasher;
    private readonly IAuditLogService       _audit;
    private readonly ICurrentUserService    _currentUser;

    public ResetPasswordCommandHandler(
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

    public async Task<bool> Handle(ResetPasswordCommand request, CancellationToken ct)
    {
        var user = await _readRepo.FindAsync(u => u.Id == request.TargetUserId, ct)
            ?? throw new NotFoundException(nameof(User), request.TargetUserId);

        if (request.NewPassword.Length < 6)
            throw new InvalidOperationException("Password must be at least 6 characters.");

        user.PasswordHash = _hasher.Hash(request.NewPassword);
        _writeRepo.Update(user);
        await _writeRepo.SaveChangesAsync(ct);

        await _audit.LogAsync(
            action:   AuditActions.PasswordReset,
            category: AuditCategories.Auth,
            username: _currentUser.Username ?? "admin",
            userId:   _currentUser.UserId,
            metadata: new { targetUserId = user.Id, targetUsername = user.Username },
            ct:       ct);

        return true;
    }
}
