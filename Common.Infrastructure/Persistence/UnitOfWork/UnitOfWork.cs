using Common.Application.Interfaces;
using Common.Infrastructure.Repositories;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SIM.Infrastructure.Persistence;

public interface IUnitOfWork : IDisposable
{
    IReadRepository<TEntity> ReadRepository<TEntity>() where TEntity : class;
    Task<int> SaveChangesAsync(CancellationToken ct = default);
}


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