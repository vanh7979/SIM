using Common.Application.DTOs;
using Common.Application.Interfaces;
using MediatR;
using SIM.Application.Dtos;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.Servers.Queries.GetServers;

public class GetServersQueryHandler : IRequestHandler<GetServersQuery, List<ServerDto>>
{
    private readonly IReadRepository<Server> _repo;

    public GetServersQueryHandler(IReadRepository<Server> repo) => _repo = repo;

    public Task<List<ServerDto>> Handle(GetServersQuery request, CancellationToken ct)
        => _repo.SelectAsync<ServerDto>(q =>
        {
            if (request.IsActive.HasValue)
                q = q.Where(s => s.IsActive == request.IsActive.Value);

            if (!string.IsNullOrEmpty(request.Role))
                q = q.Where(s => s.Role == request.Role);

            return q.OrderBy(s => s.Name)
                    .Select(s => new ServerDto
                    {
                        Id         = s.Id,
                        Name       = s.Name,
                        IpAddress  = s.IpAddress,
                        InternalIp = s.InternalIp,
                        Role       = s.Role,
                        JobName   = s.JobName,
                        IsActive  = s.IsActive,
                        AgentUrl  = s.AgentUrl,
                    });
        }, ct);
}
