using Common.Application.Interfaces;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Infrastructure.Persistence.DbContext;

namespace Common.Infrastructure.Repositories;

public class ServerRepository : IServerRepository
{
    private readonly SimDbContext _db;

    public ServerRepository(SimDbContext db)
    {
        _db = db;
    }

    public Task<List<Server>> GetActiveAsync(CancellationToken ct)
        => _db.Servers
            .Where(s => s.IsActive)
            .Include(s => s.Assignments)
            .ThenInclude(a => a.User)
            .ToListAsync(ct);
}
