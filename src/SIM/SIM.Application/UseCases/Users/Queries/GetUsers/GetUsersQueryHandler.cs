using Common.Application.Interfaces;
using Common.Application.Models;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.Dtos;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.Users.Queries.GetUsers;

public class GetUsersQueryHandler : IRequestHandler<GetUsersQuery, PagedResult<UserDto>>
{
    private readonly IReadRepository<User> _repo;

    public GetUsersQueryHandler(IReadRepository<User> repo) => _repo = repo;

    public async Task<PagedResult<UserDto>> Handle(GetUsersQuery request, CancellationToken ct)
    {
        var (items, total) = await _repo.SelectAsync<UserDto>(q =>
        {
            if (!string.IsNullOrEmpty(request.Search))
            {
                var s = $"%{request.Search}%";
                q = q.Where(u => EF.Functions.ILike(u.Username, s) ||
                                 EF.Functions.ILike(u.FullName,  s) ||
                                 EF.Functions.ILike(u.Email,     s));
            }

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
        }, request.Page, request.PageSize, ct);

        return new PagedResult<UserDto>
        {
            Items      = items,
            Total      = total,
            Page       = request.Page,
            PageSize   = request.PageSize,
            TotalPages = (int)Math.Ceiling(total / (double)request.PageSize),
        };
    }
}
