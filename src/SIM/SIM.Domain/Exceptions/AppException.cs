namespace SIM.Domain.Exceptions;

/// <summary>
/// Base class for all domain-level exceptions.
/// Caught by GlobalExceptionHandlerMiddleware and mapped to HTTP responses.
/// Never exposes internal details to the client.
/// </summary>
public abstract class AppException : Exception
{
    protected AppException(string message) : base(message) { }
}
