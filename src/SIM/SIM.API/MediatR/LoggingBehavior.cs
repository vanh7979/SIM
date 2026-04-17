using System.Diagnostics;
using System.Reflection;
using Common.Application.Interfaces;
using MediatR;
using Serilog.Context;

namespace SIM.API.MediatR;

public class LoggingBehavior<TRequest, TResponse> : IPipelineBehavior<TRequest, TResponse>
    where TRequest : notnull
{
    private static readonly HashSet<string> SensitiveFields = new(StringComparer.OrdinalIgnoreCase)
    {
        "password", "token", "accesstoken", "refreshtoken", "secret", "apppassword"
    };

    private readonly ILogger<LoggingBehavior<TRequest, TResponse>> _logger;
    private readonly ICurrentUserService _currentUser;

    public LoggingBehavior(
        ILogger<LoggingBehavior<TRequest, TResponse>> logger,
        ICurrentUserService currentUser)
    {
        _logger      = logger;
        _currentUser = currentUser;
    }

    public async Task<TResponse> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> next,
        CancellationToken cancellationToken)
    {
        var requestName = typeof(TRequest).Name;
        var payload     = MaskSensitiveFields(request);
        var sw          = Stopwatch.StartNew();

        using (LogContext.PushProperty("UserId",   _currentUser.UserId?.ToString() ?? "anonymous"))
        using (LogContext.PushProperty("Username", _currentUser.Username            ?? "anonymous"))
        {
            try
            {
                var response = await next();
                sw.Stop();

                _logger.LogInformation(
                    "{RequestName} completed in {Duration}ms | {@Payload}",
                    requestName, sw.ElapsedMilliseconds, payload);

                return response;
            }
            catch (Exception ex)
            {
                sw.Stop();

                _logger.LogError(ex,
                    "{RequestName} failed after {Duration}ms | {@Payload} | {Error}",
                    requestName, sw.ElapsedMilliseconds, payload, ex.Message);

                throw;
            }
        }
    }

    private static Dictionary<string, object?> MaskSensitiveFields(object request)
    {
        var result = new Dictionary<string, object?>();
        foreach (var prop in request.GetType().GetProperties(BindingFlags.Public | BindingFlags.Instance))
            result[prop.Name] = IsSensitive(prop.Name) ? "***" : prop.GetValue(request);
        return result;
    }

    private static bool IsSensitive(string name) =>
        SensitiveFields.Any(s => name.Contains(s, StringComparison.OrdinalIgnoreCase));
}
