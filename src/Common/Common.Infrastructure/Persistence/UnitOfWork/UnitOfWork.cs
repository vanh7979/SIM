using Common.Application.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using SIM.Infrastructure.Persistence;
using SIM.Infrastructure.Persistence.DbContext;

namespace Common.Infrastructure.Persistence.UnitOfWork;

public class UnitOfWork : IUnitOfWork
{
    private readonly SimDbContext _context;
    private readonly IServiceProvider _serviceProvider;

    public UnitOfWork(
        SimDbContext context,
        IServiceProvider serviceProvider)
    {
        _context = context;
        _serviceProvider = serviceProvider;
    }

    public IReadRepository<TEntity> ReadRepository<TEntity>() where TEntity : class
        => _serviceProvider.GetRequiredService<IReadRepository<TEntity>>();

    public Task<int> SaveChangesAsync(CancellationToken ct = default)
        => _context.SaveChangesAsync(ct);

    public void Dispose() => _context.Dispose();
}