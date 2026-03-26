using MediatR;

namespace SIM.Application.UseCases.Users.Commands.DeleteUser;

public class DeleteUserCommand : IRequest<bool>
{
    public Guid TargetUserId   { get; set; }
    public Guid CurrentAdminId { get; set; }
}
