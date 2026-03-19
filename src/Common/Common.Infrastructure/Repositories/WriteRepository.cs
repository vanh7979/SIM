using Common.Application.Interfaces;
using Microsoft.EntityFrameworkCore;
using SIM.Infrastructure.Persistence.DbContext;

namespace Common.Infrastructure.Repositories;

public class WriteRepository<TEntity> : IWriteRepository<TEntity>
    where TEntity : class
{
    protected readonly SimDbContext _context;
    protected readonly DbSet<TEntity> _dbSet;

    public WriteRepository(SimDbContext context)
    {
        _context = context;
        _dbSet = context.Set<TEntity>();
    }

    public async Task AddAsync(TEntity entity, CancellationToken ct = default)
    {
        await _dbSet.AddAsync(entity, ct);
    }

    public void Update(TEntity entity)
    {
        _dbSet.Update(entity);
    }

    public void Remove(TEntity entity)
    {
        _dbSet.Remove(entity);
    }
    // TODO: remove this func 
    public Task SaveChangesAsync(CancellationToken ct = default)
    {
        return _context.SaveChangesAsync(ct);
    }
}