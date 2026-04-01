using Common.Application.Interfaces;
using MediatR;
using SIM.Application.Constants;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.Users.Commands.CreateUser;

public class CreateUserCommandHandler : IRequestHandler<CreateUserCommand, Guid>
{
    private readonly IWriteRepository<User> _writeRepo;
    private readonly IReadRepository<User>  _readRepo;
    private readonly IPasswordHasher        _hasher;
    private readonly IAuditLogService       _audit;
    private readonly ICurrentUserService    _currentUser;

    public CreateUserCommandHandler(
        IWriteRepository<User> writeRepo,
        IReadRepository<User>  readRepo,
        IPasswordHasher        hasher,
        IAuditLogService       audit,
        ICurrentUserService    currentUser)
    {
        _writeRepo   = writeRepo;
        _readRepo    = readRepo;
        _hasher      = hasher;
        _audit       = audit;
        _currentUser = currentUser;
    }

    public async Task<Guid> Handle(CreateUserCommand request, CancellationToken ct)
    {
        if (await _readRepo.AnyAsync(u => u.Username == request.Username, ct))
            throw new InvalidOperationException($"Username '{request.Username}' is already taken.");

        if (await _readRepo.AnyAsync(u => u.Email == request.Email, ct))
            throw new InvalidOperationException($"Email '{request.Email}' is already registered.");

        var user = new User
        {
            Id           = Guid.NewGuid(),
            Username     = request.Username,
            Email        = request.Email,
            FullName     = request.FullName,
            PasswordHash = _hasher.Hash(request.Password),
            Role         = request.Role,
            IsActive     = true,
        };

        await _writeRepo.AddAsync(user, ct);

        await _audit.LogAsync(
            action:   AuditActions.UserCreated,
            category: AuditCategories.User,
            username: _currentUser.Username ?? "system",
            userId:   _currentUser.UserId,
            metadata: new { newUserId = user.Id, newUsername = user.Username, role = user.Role },
            ct:       ct);

        return user.Id;
    }
}
