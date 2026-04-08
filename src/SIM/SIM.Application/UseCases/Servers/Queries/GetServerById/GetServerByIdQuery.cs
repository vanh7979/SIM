using Common.Application.DTOs;
using MediatR;

namespace SIM.Application.UseCases.Servers.Queries.GetServerById;

public class GetServerByIdQuery : IRequest<ServerDto?>
{
    public Guid Id { get; set; }
}
