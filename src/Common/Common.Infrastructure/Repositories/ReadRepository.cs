using Common.Application.Interfaces;
using Microsoft.EntityFrameworkCore;
using SIM.Infrastructure.Persistence;
using SIM.Infrastructure.Persistence.DbContext;

namespace Common.Infrastructure.Repositories;

public class ReadRepository<TEntity> : IReadRepository<TEntity> where TEntity : class
{
    protected readonly SimDbContext _context;
    protected readonly DbSet<TEntity> _dbSet;

    public ReadRepository(SimDbContext  context)
    {
        _context = context;
        _dbSet = context.Set<TEntity>();
    }

    public virtual IQueryable<TEntity> Query()
    {
        return _dbSet.AsNoTracking();
    }

    public virtual async Task<TEntity?> GetByIdAsync<TId>(TId id, CancellationToken ct = default) 
        where TId : notnull
    {
        return await _dbSet.FindAsync(new object[] { id }, ct);
    }

    public virtual async Task<List<TEntity>> ListAllAsync(CancellationToken ct = default)
    {
        return await _dbSet.AsNoTracking().ToListAsync(ct);
    }
}