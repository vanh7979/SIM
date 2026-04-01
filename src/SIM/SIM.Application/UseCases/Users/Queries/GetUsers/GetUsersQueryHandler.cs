using Common.Application.Interfaces;
using MediatR;
using SIM.Application.Dtos;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.Users.Queries.GetUsers;

public class GetUsersQueryHandler : IRequestHandler<GetUsersQuery, List<UserDto>>
{
    private readonly IReadRepository<User> _repo;

    public GetUsersQueryHandler(IReadRepository<User> repo) => _repo = repo;

    public Task<List<UserDto>> Handle(GetUsersQuery request, CancellationToken ct)
        => _repo.SelectAsync<UserDto>(q =>
        {
            if (!string.IsNullOrEmpty(request.Role))
                q = q.Where(u => u.Role == request.Role);

            if (request.IsActive.HasValue)
                q = q.Where(u => u.IsActive == request.IsActive.Value);

            return q.OrderByDescending(u => u.CreatedAt)
                    .Select(u => new UserDto
                    {
                        Id        = u.Id,
                        Username  = u.Username,
                        FullName  = u.FullName,
                        Email     = u.Email,
                        Role      = u.Role,
                        IsActive  = u.IsActive,
                        CreatedAt = u.CreatedAt,
                    });
        }, ct);
}
