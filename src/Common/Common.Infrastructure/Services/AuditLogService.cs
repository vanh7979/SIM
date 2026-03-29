using System.Text.Json;
using Common.Application.DTOs;
using Common.Application.Interfaces;
using Microsoft.Extensions.Logging;
using SIM.Domain.Entities;

namespace Common.Infrastructure.Services;

public class AuditLogService : IAuditLogService
{
    private readonly IWriteRepository<AuditLog> _repo;
    private readonly ILogger<AuditLogService> _logger;
    private readonly IAuditLogPusher _pusher;

    private static readonly string FallbackDir =
        Path.Combine(AppContext.BaseDirectory, "logs", "audit-fallback");

    public AuditLogService(
        IWriteRepository<AuditLog> repo,
        ILogger<AuditLogService> logger,
        IAuditLogPusher pusher)
    {
        _repo = repo;
        _logger = logger;
        _pusher = pusher;
    }

    public async Task LogAsync(
        string action,
        string category,
        string username,
        Guid? userId = null,
        Guid? serverId = null,
        string? serverName = null,
        string? resource = null,
        object? metadata = null,
        string status = "success",
        string? errorMessage = null,
        string? ipAddress = null,
        string? sessionId = null,
        string? command = null,
        CancellationToken ct = default)
    {
        var log = new AuditLog
        {
            Action = action,
            Category = category,
            Username = username,
            UserId = userId,
            ServerId = serverId,
            ServerName = serverName,
            Resource = resource,
            Status = status,
            ErrorMessage = errorMessage,
            IpAddress = ipAddress,
            SessionId = sessionId,
            Command = command,
            Metadata = metadata is null
                ? null
                : JsonSerializer.Serialize(metadata,
                    new JsonSerializerOptions { WriteIndented = false }),
        };

        try
        {
            await _repo.AddAsync(log, ct);
            await _repo.SaveChangesAsync(ct);

            _pusher.PushToAdmins(new AuditLogDto
            {
                Id = log.Id,
                Timestamp = log.Timestamp,
                Username = log.Username,
                UserId = log.UserId,
                Action = log.Action,
                Category = log.Category,
                Status = log.Status,
                ServerId = log.ServerId,
                ServerName = log.ServerName,
                Resource = log.Resource,
                Metadata = log.Metadata,
                IpAddress = log.IpAddress,
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex,
                "AuditLog DB write failed. Action={Action} User={Username}. Falling back to file.",
                action, username);

            await WriteToFallbackFileAsync(log, ex);
        }
    }

    private static async Task WriteToFallbackFileAsync(AuditLog log, Exception dbEx)
    {
        try
        {
            Directory.CreateDirectory(FallbackDir);

            var fileName = $"audit-fallback-{log.Timestamp:yyyy-MM-dd}.jsonl";
            var filePath = Path.Combine(FallbackDir, fileName);

            var line = JsonSerializer.Serialize(new
            {
                log.Id,
                log.Timestamp,
                log.Action,
                log.Category,
                log.Username,
                log.UserId,
                log.ServerId,
                log.ServerName,
                log.Resource,
                log.Status,
                log.IpAddress,
                log.Metadata,
                log.ErrorMessage,
                log.SessionId,
                log.Command,
                DbError = dbEx.Message,
            });

            await File.AppendAllTextAsync(filePath, line + Environment.NewLine);
        }
        catch
        {
            // File write also failed — ILogger already captured the error above
        }
    }
}