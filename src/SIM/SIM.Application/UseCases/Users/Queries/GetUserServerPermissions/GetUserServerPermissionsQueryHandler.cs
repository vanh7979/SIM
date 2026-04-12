using Common.Application.Interfaces;
using MediatR;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.Users.Queries.GetUserServerPermissions;

public class GetUserServerPermissionsQueryHandler
    : IRequestHandler<GetUserServerPermissionsQuery, List<Guid>>
{
    private readonly IReadRepository<UserServerPermission> _repo;

    public GetUserServerPermissionsQueryHandler(IReadRepository<UserServerPermission> repo)
        => _repo = repo;

    public Task<List<Guid>> Handle(GetUserServerPermissionsQuery request, CancellationToken ct)
        => _repo.SelectAsync(
            q => q.Where(p => p.UserId == request.UserId)
                  .Select(p => p.ServerId),
            ct);
}
