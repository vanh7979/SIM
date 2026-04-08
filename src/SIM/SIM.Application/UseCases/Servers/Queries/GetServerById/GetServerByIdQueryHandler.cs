using Common.Application.DTOs;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.Servers.Queries.GetServerById;

public class GetServerByIdQueryHandler : IRequestHandler<GetServerByIdQuery, ServerDto?>
{
    private readonly IReadRepository<Server> _repo;

    public GetServerByIdQueryHandler(IReadRepository<Server> repo) => _repo = repo;

    public async Task<ServerDto?> Handle(GetServerByIdQuery request, CancellationToken ct)
    {
        return await _repo.Query()
            .Include(s => s.Assignments)
                .ThenInclude(a => a.User)
            .Where(s => s.Id == request.Id)
            .Select((Server s) => new ServerDto
            {
                Id         = s.Id,
                Name       = s.Name,
                IpAddress  = s.IpAddress,
                InternalIp = s.InternalIp,
                Role       = s.Role,
                JobName    = s.JobName,
                IsActive   = s.IsActive,
                AgentPort  = s.AgentPort,
                AgentUrl   = s.AgentUrl,
                Assignments = s.Assignments.Select((ServerAssignment a) => new ServerAssignmentDto
                {
                    UserId   = a.UserId,
                    FullName = a.User.FullName,
                }).ToList(),
            })
            .FirstOrDefaultAsync(ct);
    }
}
