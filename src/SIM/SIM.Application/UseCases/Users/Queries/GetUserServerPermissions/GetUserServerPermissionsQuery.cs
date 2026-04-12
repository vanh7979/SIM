using MediatR;

namespace SIM.Application.UseCases.Users.Queries.GetUserServerPermissions;

public class GetUserServerPermissionsQuery : IRequest<List<Guid>>
{
    public Guid UserId { get; set; }
}
