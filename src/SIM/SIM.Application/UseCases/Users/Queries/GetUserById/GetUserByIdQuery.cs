using MediatR;
using SIM.Application.Dtos;

namespace SIM.Application.UseCases.Users.Queries.GetUserById;

public class GetUserByIdQuery : IRequest<UserDto>
{
    public Guid Id { get; set; }
}
