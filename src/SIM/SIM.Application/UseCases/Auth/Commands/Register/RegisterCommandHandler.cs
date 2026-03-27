using Common.Application.Interfaces;
using MediatR;
using SIM.Application.Constants;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.Auth.Commands.Register;

public class RegisterCommandHandler : IRequestHandler<RegisterCommand, RegisterResponse>
{
    private readonly IWriteRepository<User>  _userWriteRepo;
    private readonly IReadRepository<User>   _userReadRepo;
    private readonly IPasswordHasher         _hasher;
    private readonly IAuditLogService        _audit;
    private readonly ICurrentUserService     _currentUser;

    public RegisterCommandHandler(
        IWriteRepository<User> userWriteRepo,
        IReadRepository<User>  userReadRepo,
        IPasswordHasher        hasher,
        IAuditLogService       audit,
        ICurrentUserService    currentUser)
    {
        _userWriteRepo = userWriteRepo;
        _userReadRepo  = userReadRepo;
        _hasher        = hasher;
        _audit         = audit;
        _currentUser   = currentUser;
    }

    public async Task<RegisterResponse> Handle(RegisterCommand request, CancellationToken cancellationToken)
    {
        if (request.Password != request.ConfirmPassword)
            throw new ArgumentException("Password confirmation does not match.");

        if (await _userReadRepo.AnyAsync(u => u.Username == request.Username, cancellationToken))
            throw new InvalidOperationException("Account already exists.");

        var user = new User
        {
            Id           = Guid.NewGuid(),
            Username     = request.Username,
            FullName     = request.FullName,
            PasswordHash = _hasher.Hash(request.Password),
            Role         = "User",
            IsActive     = true,
        };

        await _userWriteRepo.AddAsync(user, cancellationToken);

        await _audit.LogAsync(
            action:   AuditActions.UserCreated,
            category: AuditCategories.User,
            username: _currentUser.Username ?? "admin",
            userId:   _currentUser.UserId,
            metadata: new { newUserId = user.Id, newUsername = user.Username },
            ct:       cancellationToken);

        return new RegisterResponse(user.Id, "Account registered successfully.");
    }
}
