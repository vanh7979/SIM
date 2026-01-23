namespace Common.Application.Interfaces;

public interface IReadRepository<TEntity> where TEntity : class
{
    IQueryable<TEntity> Query();
    Task<TEntity?> GetByIdAsync<TId>(TId id, CancellationToken ct = default) where TId : notnull;
    Task<List<TEntity>> ListAllAsync(CancellationToken ct = default);
}