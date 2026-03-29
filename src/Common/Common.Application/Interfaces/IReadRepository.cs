using System.Linq.Expressions;

namespace Common.Application.Interfaces;

public interface IReadRepository<TEntity> where TEntity : class
{
    IQueryable<TEntity> Query();

    Task<TEntity?> GetByIdAsync<TId>(TId id, CancellationToken ct = default) where TId : notnull;

    Task<TEntity?> FindAsync(Expression<Func<TEntity, bool>> predicate, CancellationToken ct = default);

    Task<bool> AnyAsync(Expression<Func<TEntity, bool>> predicate, CancellationToken ct = default);

    Task<List<TEntity>> ListAllAsync(CancellationToken ct = default);

    /// <summary>
    /// Applies a LINQ transform (Where/OrderBy/Select) and materializes the result.
    /// Keeps EF Core's ToListAsync inside Infrastructure — callers only use System.Linq.
    /// </summary>
    Task<List<TResult>> SelectAsync<TResult>(
        Func<IQueryable<TEntity>, IQueryable<TResult>> transform,
        CancellationToken ct = default);

    Task<(List<TResult> Items, int Total)> SelectAsync<TResult>(
        Func<IQueryable<TEntity>, IQueryable<TResult>> transform,
        int page,
        int pageSize,
        CancellationToken ct = default);
}
