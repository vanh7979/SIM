using System.Diagnostics;
using Common.Application.Interfaces;
using MediatR;
using Serilog.Context;

namespace SIM.API.MediatR;

public sealed class LoggingBehavior<TRequest, TResponse> : IPipelineBehavior<TRequest, TResponse>
    where TRequest : notnull
{
    private readonly ILogger<LoggingBehavior<TRequest, TResponse>> _logger;
    private readonly ICurrentUserService _currentUser;
    private readonly IHttpContextAccessor _http;

    public LoggingBehavior(
        ILogger<LoggingBehavior<TRequest, TResponse>> logger,
        ICurrentUserService currentUser,
        IHttpContextAccessor http)
    {
        _logger      = logger;
        _currentUser = currentUser;
        _http        = http;
    }

    public async Task<TResponse> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> next,
        CancellationToken cancellationToken)
    {
        // Background jobs have no HttpContext — skip logging pipeline
        if (_http.HttpContext is null)
            return await next();

        var name = typeof(TRequest).Name;
        var sw   = Stopwatch.StartNew();

        using (LogContext.PushProperty("UserId",   _currentUser.UserId))
        using (LogContext.PushProperty("Username", _currentUser.Username))
        {
            try
            {
                var response = await next();
                sw.Stop();
                _logger.LogInformation("Handled {Request} in {ElapsedMs}ms", name, sw.ElapsedMilliseconds);
                return response;
            }
            catch (Exception ex)
            {
                sw.Stop();
                _logger.LogError(ex, "Failed {Request} after {ElapsedMs}ms", name, sw.ElapsedMilliseconds);
                throw;
            }
        }
    }
}
