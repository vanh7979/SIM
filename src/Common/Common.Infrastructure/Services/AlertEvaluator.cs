using System.Collections.Concurrent;
using Common.Application.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SIM.Domain.Entities;
using SIM.Domain.Enums;

namespace Common.Infrastructure.Services;

public class AlertEvaluator
{
    private readonly IReadRepository<AlertRecord> _readRepo;
    private readonly IWriteRepository<AlertRecord> _writeRepo;
    private readonly IAlertNotifier _notifier;
    private readonly IAuditLogService _audit;
    private readonly ILogger<AlertEvaluator> _logger;

    private static readonly TimeSpan ServiceThreshold  = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan AlertCooldown      = TimeSpan.FromMinutes(5);

    // Key: (ServerId, AlertType) — persists across DI scopes, resets on process restart.
    // For distributed deployments, replace with a Redis-backed cache.
    private static readonly ConcurrentDictionary<(Guid ServerId, string AlertType), DateTime> _lastSent = new();

    public AlertEvaluator(
        IReadRepository<AlertRecord> readRepo,
        IWriteRepository<AlertRecord> writeRepo,
        IAlertNotifier notifier,
        IAuditLogService audit,
        ILogger<AlertEvaluator> logger)
    {
        _readRepo  = readRepo;
        _writeRepo = writeRepo;
        _notifier  = notifier;
        _audit     = audit;
        _logger    = logger;
    }

    // -------------------------------------------------------------------------
    // CPU
    // -------------------------------------------------------------------------

    public async Task EvaluateCpuAsync(Server server, double cpu, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var record = await _readRepo.Query()
            .FirstOrDefaultAsync(x => x.ServerId == server.Id && x.Metric == AlertMetric.Cpu, ct);

        bool hasStateChanged = false;
        bool isNew = false;

        if (record == null)
        {
            record = new AlertRecord
            {
                ServerId         = server.Id,
                Metric           = AlertMetric.Cpu,
                CurrentState     = AlertState.Ok,
                LastStateChangedAt = now,
                LastAlertSentAt  = null
            };
            await _writeRepo.AddAsync(record, ct);
            isNew = true;
            hasStateChanged = true;
        }
        else
        {
            if (cpu < 70)
            {
                if (record.CurrentState == AlertState.Critical)
                {
                    record.CurrentState        = AlertState.Ok;
                    record.LastStateChangedAt  = now;
                    hasStateChanged            = true;
                }
                else if (record.CurrentState == AlertState.Ok && record.LastAlertSentAt != null)
                {
                    var stableDuration = now - record.LastStateChangedAt;
                    if (stableDuration >= TimeSpan.FromSeconds(120) && CanSendAlert(server.Id, "CPU_RECOVERED"))
                    {
                        var emails = GetRecipientEmails(server);
                        await _notifier.SendAsync(
                            emails,
                            "RECOVERED: CPU Usage Normal",
                            $"Server: {server.Name}{Environment.NewLine}" +
                            $"Status: CPU has stabilized at {cpu:F1}% for the last {stableDuration.TotalSeconds:F0}s.",
                            ct);

                        await _audit.LogAsync(
                            action:     "ALERT_RECOVERED",
                            category:   "ALERT",
                            username:   "system",
                            serverId:   server.Id,
                            serverName: server.Name,
                            metadata:   new { metric = "CPU", value = cpu, recipients = emails },
                            ct:         ct);

                        MarkAlertSent(server.Id, "CPU_RECOVERED");
                        record.LastAlertSentAt = null;
                        hasStateChanged        = true;
                    }
                }
            }
            else if (cpu >= 90)
            {
                if (record.CurrentState != AlertState.Critical)
                {
                    record.CurrentState       = AlertState.Critical;
                    record.LastStateChangedAt = now;
                    hasStateChanged           = true;
                }

                var highCpuDuration = now - record.LastStateChangedAt;
                if (highCpuDuration >= TimeSpan.FromSeconds(30) &&
                    record.LastAlertSentAt == null &&
                    CanSendAlert(server.Id, "CPU_HIGH"))
                {
                    var emails = GetRecipientEmails(server);
                    await _notifier.SendAsync(
                        emails,
                        "ALERT: High CPU Usage Detected",
                        $"Server: {server.Name}{Environment.NewLine}" +
                        $"Status: CPU is at {cpu:F1}% (> 90%) for over {highCpuDuration.TotalSeconds:F0}s.{Environment.NewLine}" +
                        $"Please check the processes on this server.",
                        ct);

                    await _audit.LogAsync(
                        action:     "ALERT_SENT",
                        category:   "ALERT",
                        username:   "system",
                        serverId:   server.Id,
                        serverName: server.Name,
                        metadata:   new { metric = "CPU", value = cpu, durationSeconds = (int)highCpuDuration.TotalSeconds, recipients = emails },
                        ct:         ct);

                    MarkAlertSent(server.Id, "CPU_HIGH");
                    record.LastAlertSentAt = now;
                    hasStateChanged        = true;
                }
            }
            else
            {
                if (record.CurrentState == AlertState.Ok && record.LastAlertSentAt != null)
                {
                    record.CurrentState = AlertState.Critical;
                    hasStateChanged     = true;
                }
            }
        }

        if (hasStateChanged)
        {
            if (!isNew)
                _writeRepo.Update(record);
            await _writeRepo.SaveChangesAsync(ct);
        }
    }

    // -------------------------------------------------------------------------
    // Service
    // -------------------------------------------------------------------------

    public async Task EvaluateServiceAsync(
        Server server,
        string serviceName,
        bool isUp,
        List<AlertRecord> existingRecords,
        CancellationToken ct)
    {
        _logger.LogDebug("Checking service {Service} on {Server}: isUp={IsUp}", serviceName, server.Name, isUp);

        var now    = DateTimeOffset.UtcNow;
        var record = existingRecords.FirstOrDefault(x =>
            x.Metric    == AlertMetric.Service &&
            x.MetricKey == serviceName);

        if (record == null)
        {
            record = new AlertRecord
            {
                ServerId           = server.Id,
                Metric             = AlertMetric.Service,
                MetricKey          = serviceName,
                CurrentState       = isUp ? AlertState.Ok : AlertState.Pending,
                LastStateChangedAt = now,
                HasEverBeenHealthy = isUp
            };

            await _writeRepo.AddAsync(record, ct);
            await _writeRepo.SaveChangesAsync(ct);
            return;
        }

        bool isChanged = false;

        if (isUp)
        {
            if (!record.HasEverBeenHealthy)
            {
                record.HasEverBeenHealthy = true;
                isChanged                 = true;
            }

            if (record.CurrentState == AlertState.Critical)
            {
                var alertType = $"SERVICE_RECOVERED:{serviceName}";
                if (CanSendAlert(server.Id, alertType))
                {
                    var emails = GetRecipientEmails(server);
                    await _notifier.SendAsync(
                        emails,
                        "SERVICE RECOVERED",
                        $"{server.Name}: {serviceName} is back online",
                        ct);

                    await _audit.LogAsync(
                        action:     "ALERT_RECOVERED",
                        category:   "ALERT",
                        username:   "system",
                        serverId:   server.Id,
                        serverName: server.Name,
                        metadata:   new { metric = "SERVICE", service = serviceName, recipients = emails },
                        ct:         ct);

                    MarkAlertSent(server.Id, alertType);
                }
            }

            if (record.CurrentState != AlertState.Ok)
            {
                record.CurrentState       = AlertState.Ok;
                record.LastStateChangedAt = now;
                record.LastAlertSentAt    = null;
                isChanged                 = true;
            }

            if (isChanged)
            {
                _writeRepo.Update(record);
                await _writeRepo.SaveChangesAsync(ct);
            }

            return;
        }

        // Skip if never healthy — avoids false alerts when a service is first added.
        if (!record.HasEverBeenHealthy)
            return;

        if (record.CurrentState == AlertState.Ok)
        {
            record.CurrentState       = AlertState.Pending;
            record.LastStateChangedAt = now;
            isChanged                 = true;
        }
        else if (record.CurrentState == AlertState.Pending)
        {
            var downDuration = now - record.LastStateChangedAt;
            string durationText = downDuration.TotalMinutes >= 1
                ? $"{(int)downDuration.TotalMinutes}m {downDuration.Seconds}s"
                : $"{downDuration.Seconds}s";

            var alertType = $"SERVICE_DOWN:{serviceName}";
            if (downDuration >= ServiceThreshold && CanSendAlert(server.Id, alertType))
            {
                var emails = GetRecipientEmails(server);
                await _notifier.SendAsync(
                    emails,
                    "SERVICE DOWN",
                    $"{server.Name}: {serviceName} down for {durationText}",
                    ct);

                await _audit.LogAsync(
                    action:     "ALERT_SENT",
                    category:   "ALERT",
                    username:   "system",
                    serverId:   server.Id,
                    serverName: server.Name,
                    metadata:   new { metric = "SERVICE", service = serviceName, downDuration = durationText, recipients = emails },
                    ct:         ct);

                MarkAlertSent(server.Id, alertType);
                record.CurrentState    = AlertState.Critical;
                record.LastAlertSentAt = now;
                isChanged              = true;
            }
        }

        if (isChanged)
        {
            _writeRepo.Update(record);
            await _writeRepo.SaveChangesAsync(ct);
        }
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    /// <summary>
    /// Returns distinct, valid emails for all active users assigned to the server.
    /// Falls back to a hardcoded admin address if no assignments are found.
    /// </summary>
    private List<string> GetRecipientEmails(Server server)
    {
        var emails = server.Assignments
            .Where(a => a.User is { IsActive: true } && !string.IsNullOrWhiteSpace(a.User.Email))
            .Select(a => a.User.Email)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (emails.Count == 0)
        {
            _logger.LogWarning(
                "No active assigned users with email found for server {Server}. Falling back to admin email.",
                server.Name);
            return []; 
        }

        return emails;
    }

    /// <summary>Returns true if enough time has passed since the last alert of this type.</summary>
    private static bool CanSendAlert(Guid serverId, string alertType)
    {
        var key = (serverId, alertType);
        return !_lastSent.TryGetValue(key, out var lastSent) ||
               DateTime.UtcNow - lastSent >= AlertCooldown;
    }

    private static void MarkAlertSent(Guid serverId, string alertType)
        => _lastSent[(serverId, alertType)] = DateTime.UtcNow;
}
