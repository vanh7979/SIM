using MediatR;

namespace SIM.Application.UseCases.Users.Commands.ChangeUserStatus;

public class ChangeUserStatusCommand : IRequest<bool>
{
    public Guid Id       { get; set; }
    public bool IsActive { get; set; }
}
