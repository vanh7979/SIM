using Common.Application.Interfaces;
using Common.Infrastructure.Configuration;
using MediatR;
using Microsoft.Extensions.Options;
using SIM.Application.Constants;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.Auth.Commands.Login;

public class LoginCommandHandler : IRequestHandler<LoginCommand, LoginResponse>
{
    private readonly IReadRepository<User> _userRepo;
    private readonly IJwtTokenGenerator    _jwtTokenGenerator;
    private readonly IPasswordHasher       _hasher;
    private readonly IAuditLogService      _audit;
    private readonly JwtOptions            _jwtOptions;

    public LoginCommandHandler(
        IReadRepository<User> userRepo,
        IJwtTokenGenerator    jwtTokenGenerator,
        IPasswordHasher       hasher,
        IAuditLogService      audit,
        IOptions<JwtOptions>  jwtOptions)
    {
        _userRepo          = userRepo;
        _jwtTokenGenerator = jwtTokenGenerator;
        _hasher            = hasher;
        _audit             = audit;
        _jwtOptions        = jwtOptions.Value;
    }

    public async Task<LoginResponse> Handle(LoginCommand request, CancellationToken cancellationToken)
    {
        var user = await _userRepo.FindAsync(u => u.Username == request.Username, cancellationToken);

        if (user == null || !user.IsActive || !_hasher.Verify(request.Password, user.PasswordHash))
        {
            await _audit.LogAsync(
                action:       AuditActions.LoginFailed,
                category:     AuditCategories.Auth,
                username:     request.Username,
                status:       "failed",
                errorMessage: "Invalid credentials or account inactive",
                ct:           cancellationToken);

            throw new UnauthorizedAccessException("Invalid credentials");
        }

        var token = _jwtTokenGenerator.GenerateToken(user);

        await _audit.LogAsync(
            action:   AuditActions.LoginSuccess,
            category: AuditCategories.Auth,
            username: user.Username,
            userId:   user.Id,
            ct:       cancellationToken);

        return new LoginResponse(token, _jwtOptions.ExpiresInMinutes * 60);
    }
}
