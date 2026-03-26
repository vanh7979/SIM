using Common.Application.Interfaces;
using MediatR;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Auth.Commands.ResetPassword;

public class ResetPasswordCommandHandler : IRequestHandler<ResetPasswordCommand, bool>
{
    private readonly IReadRepository<User>  _readRepo;
    private readonly IWriteRepository<User> _writeRepo;
    private readonly IPasswordHasher        _hasher;

    public ResetPasswordCommandHandler(
        IReadRepository<User>  readRepo,
        IWriteRepository<User> writeRepo,
        IPasswordHasher        hasher)
    {
        _readRepo  = readRepo;
        _writeRepo = writeRepo;
        _hasher    = hasher;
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
        return true;
    }
}
