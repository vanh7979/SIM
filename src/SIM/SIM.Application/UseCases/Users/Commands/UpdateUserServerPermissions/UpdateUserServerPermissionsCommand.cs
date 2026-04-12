using MediatR;

namespace SIM.Application.UseCases.Users.Commands.UpdateUserServerPermissions;

public class UpdateUserServerPermissionsCommand : IRequest
{
    public Guid       UserId    { get; set; }
    public List<Guid> ServerIds { get; set; } = [];
}
