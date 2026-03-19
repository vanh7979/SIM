namespace SIM.Application.UseCases.Auth.Commands.Register;

public record RegisterResponse(
    Guid UserId,
    string Message
);