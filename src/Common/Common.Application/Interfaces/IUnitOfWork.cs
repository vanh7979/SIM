namespace Common.Application.Interfaces;

public interface IUnitOfWork : IDisposable
{
    IReadRepository<TEntity> ReadRepository<TEntity>() where TEntity : class;
    Task<int> SaveChangesAsync(CancellationToken ct = default);
}