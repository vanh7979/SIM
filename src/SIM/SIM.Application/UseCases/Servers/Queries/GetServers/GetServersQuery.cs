using Common.Application.DTOs;
using MediatR;

namespace SIM.Application.UseCases.Servers.Queries.GetServers;

public class GetServersQuery : IRequest<List<ServerDto>>
{
    public bool?   IsActive { get; set; }
    public string? Role     { get; set; }
}
