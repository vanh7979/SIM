using MediatR;

namespace SIM.Application.UseCases.Auth.Commands.Login;

public record LoginCommand(
    string Username,
    string Password
) : IRequest<LoginResponse>;