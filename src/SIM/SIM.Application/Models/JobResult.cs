namespace SIM.Application.Models;

public record JobResult(
    string  Status,
    object? Data,
    string? Error
);
