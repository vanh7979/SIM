using Common.Application.Models;
using MediatR;
using SIM.Application.Dtos;

namespace SIM.Application.UseCases.Users.Queries.GetUsers;

public class GetUsersQuery : PagedQuery, IRequest<PagedResult<UserDto>>
{
    public string? Role     { get; set; }
    public bool?   IsActive { get; set; }
}
