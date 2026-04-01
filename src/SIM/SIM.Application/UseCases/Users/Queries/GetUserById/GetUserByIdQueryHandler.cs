using Common.Application.Interfaces;
using MediatR;
using SIM.Application.Dtos;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Users.Queries.GetUserById;

public class GetUserByIdQueryHandler : IRequestHandler<GetUserByIdQuery, UserDto>
{
    private readonly IReadRepository<User> _repo;

    public GetUserByIdQueryHandler(IReadRepository<User> repo) => _repo = repo;

    public async Task<UserDto> Handle(GetUserByIdQuery request, CancellationToken ct)
    {
        var results = await _repo.SelectAsync<UserDto>(q =>
            q.Where(u => u.Id == request.Id)
             .Select(u => new UserDto
             {
                 Id        = u.Id,
                 Username  = u.Username,
                 FullName  = u.FullName,
                 Email     = u.Email,
                 Role      = u.Role,
                 IsActive  = u.IsActive,
                 CreatedAt = u.CreatedAt,
             }), ct);

        return results.FirstOrDefault()
            ?? throw new NotFoundException(nameof(User), request.Id);
    }
}
