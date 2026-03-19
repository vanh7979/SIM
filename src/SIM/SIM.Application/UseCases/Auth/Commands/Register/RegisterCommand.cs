using MediatR;

namespace SIM.Application.UseCases.Auth.Commands.Register;

public record RegisterCommand(
    string Username, 
    string FullName, 
    string Password, 
    string ConfirmPassword
) : IRequest<RegisterResponse>;