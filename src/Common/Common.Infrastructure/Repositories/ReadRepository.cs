using System.Linq.Expressions;
using Common.Application.Interfaces;
using Microsoft.EntityFrameworkCore;
using SIM.Infrastructure.Persistence.DbContext;

namespace Common.Infrastructure.Repositories;

public class ReadRepository<TEntity> : IReadRepository<TEntity> where TEntity : class
{
    protected readonly SimDbContext _context;
    protected readonly DbSet<TEntity> _dbSet;

    public ReadRepository(SimDbContext context)
    {
        _context = context;
        _dbSet   = context.Set<TEntity>();
    }

    public virtual IQueryable<TEntity> Query()
        => _dbSet.AsNoTracking();

    public virtual async Task<TEntity?> GetByIdAsync<TId>(TId id, CancellationToken ct = default)
        where TId : notnull
        => await _dbSet.FindAsync(new object[] { id }, ct);

    public virtual async Task<TEntity?> FindAsync(
        Expression<Func<TEntity, bool>> predicate,
        CancellationToken ct = default)
        => await _dbSet.AsNoTracking().FirstOrDefaultAsync(predicate, ct);

    public virtual async Task<bool> AnyAsync(
        Expression<Func<TEntity, bool>> predicate,
        CancellationToken ct = default)
        => await _dbSet.AnyAsync(predicate, ct);

    public virtual async Task<List<TEntity>> ListAllAsync(CancellationToken ct = default)
        => await _dbSet.AsNoTracking().ToListAsync(ct);

    public virtual async Task<List<TResult>> SelectAsync<TResult>(
        Func<IQueryable<TEntity>, IQueryable<TResult>> transform,
        CancellationToken ct = default)
        => await transform(_dbSet.AsNoTracking()).ToListAsync(ct);
}
