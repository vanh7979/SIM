namespace SIM.Application.UseCases.Auth.Commands.Login;

public record LoginResponse(
    string AccessToken,
    int ExpiresIn
);