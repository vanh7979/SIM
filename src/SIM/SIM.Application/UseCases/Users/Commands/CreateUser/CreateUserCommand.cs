using MediatR;

namespace SIM.Application.UseCases.Users.Commands.CreateUser;

public class CreateUserCommand : IRequest<Guid>
{
    public string Username { get; set; } = null!;
    public string Email    { get; set; } = null!;
    public string FullName { get; set; } = null!;
    public string Password { get; set; } = null!;
    public string Role     { get; set; } = "User";
}
