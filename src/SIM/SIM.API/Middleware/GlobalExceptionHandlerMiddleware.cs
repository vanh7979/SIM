using System.Net;
using System.Text.Json;
using SIM.Domain.Exceptions;

namespace SIM.API.Middleware;

public sealed class GlobalExceptionHandlerMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<GlobalExceptionHandlerMiddleware> _logger;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public GlobalExceptionHandlerMiddleware(
        RequestDelegate next,
        ILogger<GlobalExceptionHandlerMiddleware> logger)
    {
        _next   = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            await HandleExceptionAsync(context, ex);
        }
    }

    private async Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        var (statusCode, message) = exception switch
        {
            NotFoundException  notFound   => (HttpStatusCode.NotFound,           notFound.Message),
            ForbiddenException forbidden  => (HttpStatusCode.Forbidden,          forbidden.Message),
            UnauthorizedAccessException   => (HttpStatusCode.Unauthorized,       "Unauthorized."),
            ArgumentException      argEx  => (HttpStatusCode.BadRequest,         argEx.Message),
            InvalidOperationException opEx => (HttpStatusCode.BadRequest,        opEx.Message),

            _ => (HttpStatusCode.InternalServerError, "An unexpected error occurred. Please try again later.")
        };

        if ((int)statusCode >= 500)
            _logger.LogError(exception,
                "Unhandled server error [{Status}] on {Method} {Path}",
                (int)statusCode, context.Request.Method, context.Request.Path);
        else
            _logger.LogWarning(exception,
                "Client error [{Status}] on {Method} {Path}: {Message}",
                (int)statusCode, context.Request.Method, context.Request.Path, exception.Message);

        context.Response.StatusCode  = (int)statusCode;
        context.Response.ContentType = "application/json";

        var body = JsonSerializer.Serialize(new { message }, JsonOptions);
        await context.Response.WriteAsync(body);
    }
}
