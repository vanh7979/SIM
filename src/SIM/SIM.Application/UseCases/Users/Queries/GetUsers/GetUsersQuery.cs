using MediatR;
using SIM.Application.Dtos;

namespace SIM.Application.UseCases.Users.Queries.GetUsers;

public class GetUsersQuery : IRequest<List<UserDto>>
{
    public string? Role     { get; set; }
    public bool?   IsActive { get; set; }
}
