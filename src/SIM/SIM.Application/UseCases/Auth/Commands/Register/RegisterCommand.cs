using MediatR;

namespace SIM.Application.UseCases.Auth.Commands.Register;

public record RegisterCommand(
    string Username, 
    string Password, 
    string FullName, 
    string Role
) : IRequest<RegisterResponse>;