namespace SIM.Domain.Exceptions;

/// <summary>Maps to HTTP 403 Forbidden. Thrown when a user is authenticated but lacks permission.</summary>
public sealed class ForbiddenException : AppException
{
    public ForbiddenException(string message = "You do not have permission to access this resource.")
        : base(message) { }
}
