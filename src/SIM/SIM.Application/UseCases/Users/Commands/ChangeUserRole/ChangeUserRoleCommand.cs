using MediatR;

namespace SIM.Application.UseCases.Users.Commands.ChangeUserRole;

public class ChangeUserRoleCommand : IRequest<bool>
{
    public Guid   Id      { get; set; }
    public string NewRole { get; set; } = string.Empty;
}
