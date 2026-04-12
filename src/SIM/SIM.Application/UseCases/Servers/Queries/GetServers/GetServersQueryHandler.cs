using Common.Application.DTOs;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.Servers.Queries.GetServers;

public class GetServersQueryHandler : IRequestHandler<GetServersQuery, List<ServerDto>>
{
    private readonly IReadRepository<Server> _repo;
    private readonly ICurrentUserService     _currentUser;

    public GetServersQueryHandler(IReadRepository<Server> repo, ICurrentUserService currentUser)
    {
        _repo        = repo;
        _currentUser = currentUser;
    }

    public async Task<List<ServerDto>> Handle(GetServersQuery request, CancellationToken ct)
    {
        var q = _repo.Query()
            .Include(s => s.Assignments)
                .ThenInclude(a => a.User)
            .Include(s => s.UserPermissions)
            .AsQueryable();

        // Non-admin users only see servers they have explicit permission for
        if (_currentUser.Role != "Admin" && _currentUser.UserId.HasValue)
            q = q.Where(s => s.UserPermissions.Any(p => p.UserId == _currentUser.UserId.Value));

        if (request.IsActive.HasValue)
            q = q.Where(s => s.IsActive == request.IsActive.Value);

        if (!string.IsNullOrEmpty(request.Role))
            q = q.Where(s => s.Role == request.Role);

        return await q.OrderBy(s => s.Name)
            .Select((Server s) => new ServerDto
            {
                Id          = s.Id,
                Name        = s.Name,
                IpAddress   = s.IpAddress,
                InternalIp  = s.InternalIp,
                Role        = s.Role,
                JobName     = s.JobName,
                IsActive    = s.IsActive,
                AgentPort   = s.AgentPort,
                AgentUrl    = s.AgentUrl,
                Assignments = s.Assignments.Select((ServerAssignment a) => new ServerAssignmentDto
                {
                    UserId   = a.UserId,
                    FullName = a.User.FullName,
                }).ToList(),
            })
            .ToListAsync(ct);
    }
}
