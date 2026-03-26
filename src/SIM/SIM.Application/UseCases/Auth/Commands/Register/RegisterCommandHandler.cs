using Common.Application.Interfaces;
using MediatR;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.Auth.Commands.Register;

public class RegisterCommandHandler : IRequestHandler<RegisterCommand, RegisterResponse>
{
    private readonly IWriteRepository<User> _userWriteRepo;
    private readonly IReadRepository<User>  _userReadRepo;
    private readonly IPasswordHasher        _hasher;

    public RegisterCommandHandler(
        IWriteRepository<User> userWriteRepo,
        IReadRepository<User>  userReadRepo,
        IPasswordHasher        hasher)
    {
        _userWriteRepo = userWriteRepo;
        _userReadRepo  = userReadRepo;
        _hasher        = hasher;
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

        return new RegisterResponse(user.Id, "Account registered successfully.");
    }
}
