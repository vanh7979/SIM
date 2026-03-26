using Common.Application.Interfaces;
using Common.Infrastructure.Configuration;
using MediatR;
using Microsoft.Extensions.Options;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.Auth.Commands.Login;

public class LoginCommandHandler : IRequestHandler<LoginCommand, LoginResponse>
{
    private readonly IReadRepository<User> _userRepo;
    private readonly IJwtTokenGenerator    _jwtTokenGenerator;
    private readonly IPasswordHasher       _hasher;
    private readonly JwtOptions            _jwtOptions;

    public LoginCommandHandler(
        IReadRepository<User> userRepo,
        IJwtTokenGenerator    jwtTokenGenerator,
        IPasswordHasher       hasher,
        IOptions<JwtOptions>  jwtOptions)
    {
        _userRepo          = userRepo;
        _jwtTokenGenerator = jwtTokenGenerator;
        _hasher            = hasher;
        _jwtOptions        = jwtOptions.Value;
    }

    public async Task<LoginResponse> Handle(LoginCommand request, CancellationToken cancellationToken)
    {
        var user = await _userRepo.FindAsync(u => u.Username == request.Username, cancellationToken);

        if (user == null || !user.IsActive || !_hasher.Verify(request.Password, user.PasswordHash))
            throw new UnauthorizedAccessException("Invalid credentials");

        var token = _jwtTokenGenerator.GenerateToken(user);
        return new LoginResponse(token, _jwtOptions.ExpiresInMinutes * 60);
    }
}
