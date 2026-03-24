namespace SIM.Domain.Exceptions;

/// <summary>Maps to HTTP 404 Not Found.</summary>
public sealed class NotFoundException : AppException
{
    public NotFoundException(string resource, object id)
        : base($"{resource} '{id}' was not found.") { }

    public NotFoundException(string message) : base(message) { }
}
