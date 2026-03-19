using MediatR;
using SIM.Infrastructure.Persistence.DbContext;

namespace SIM.API.MediatR;

public class UnitOfWorkBehavior<TRequest, TResponse> : IPipelineBehavior<TRequest, TResponse> where TRequest : notnull
{
    private readonly SimDbContext _dbContext;
    private readonly ILogger<UnitOfWorkBehavior<TRequest, TResponse>> _logger;

    public UnitOfWorkBehavior(
        SimDbContext dbContext,
        ILogger<UnitOfWorkBehavior<TRequest, TResponse>> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task<TResponse> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> next,
        CancellationToken cancellationToken)
    {
        var response = await next();

        var requestName = typeof(TRequest).Name;

        if (!requestName.EndsWith("Command"))
            return response;

        try
        {
            if (!_dbContext.ChangeTracker.HasChanges())
                return response;

            await _dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, 
                "Error while saving changes for {Request}", requestName);

            throw;
        }

        return response;
    }
}