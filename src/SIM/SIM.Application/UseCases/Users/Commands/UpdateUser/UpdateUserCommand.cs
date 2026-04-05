using MediatR;

namespace SIM.Application.UseCases.Users.Commands.UpdateUser;

public class UpdateUserCommand : IRequest
{
    public Guid    Id       { get; set; }
    public string? FullName { get; set; }
    public string? Email    { get; set; }
}
