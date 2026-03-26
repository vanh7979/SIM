using Common.Application.Interfaces;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Infrastructure.Persistence.DbContext;

namespace Common.Infrastructure.Repositories;

public class UserRepository : ReadRepository<User>, IUserRepository
{
    public UserRepository(SimDbContext context) : base(context) { }

    public async Task<User?> GetWithAssignmentsAsync(Guid id, CancellationToken ct = default)
        => await _dbSet
            .Include(u => u.Assignments)
            .FirstOrDefaultAsync(u => u.Id == id, ct);
}
