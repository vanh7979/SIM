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

    private static readonly TimeSpan ServiceThreshold = TimeSpan.FromMinutes(3);
    private static readonly TimeSpan AlertCooldown = TimeSpan.FromMinutes(8);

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
        _readRepo = readRepo;
        _writeRepo = writeRepo;
        _notifier = notifier;
        _audit = audit;
        _logger = logger;
    }

    // -------------------------------------------------------------------------
    // CPU
    // -------------------------------------------------------------------------

    public async Task EvaluateCpuAsync(Server server, double cpu, int cores, CancellationToken ct)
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
                ServerId = server.Id,
                Metric = AlertMetric.Cpu,
                CurrentState = AlertState.Ok,
                LastStateChangedAt = now,
                LastAlertSentAt = null
            };
            await _writeRepo.AddAsync(record, ct);
            isNew = true;
            hasStateChanged = true;
        }
        else
        {
            if (cpu < 65)
            {
                if (record.CurrentState == AlertState.Critical)
                {
                    record.CurrentState = AlertState.Ok;
                    record.LastStateChangedAt = now;
                    hasStateChanged = true;
                }
                else if (record.CurrentState == AlertState.Ok && record.LastAlertSentAt != null)
                {
                    var stableDuration = now - record.LastStateChangedAt;
                    if (stableDuration >= TimeSpan.FromSeconds(120))
                    {
                        await _audit.LogAsync(
                            action: "ALERT_RECOVERED",
                            category: "ALERT",
                            username: "system",
                            serverId: server.Id,
                            serverName: server.Name,
                            metadata: new { metric = "CPU", value = cpu },
                            ct: ct);

                        record.LastAlertSentAt = null;
                        hasStateChanged = true;
                    }
                }
            }
            else if (cpu >= 80)
            {
                if (record.CurrentState != AlertState.Critical)
                {
                    record.CurrentState = AlertState.Critical;
                    record.LastStateChangedAt = now;
                    hasStateChanged = true;
                }

                var highCpuDuration = now - record.LastStateChangedAt;
                if (highCpuDuration >= TimeSpan.FromMinutes(3) &&
                    record.LastAlertSentAt == null &&
                    CanSendAlert(server.Id, "CPU_HIGH"))
                {
                    string cpuDurationText = highCpuDuration.TotalMinutes >= 1
                        ? $"{(int)highCpuDuration.TotalMinutes}m {highCpuDuration.Seconds}s"
                        : $"{highCpuDuration.Seconds}s";

                    var emails = GetRecipientEmails(server);
                    await _notifier.SendAsync(
                        emails,
                        $"[ALERT] High CPU Usage — {server.Name}",
                        FormatAlertBody(
                            title: "High CPU Usage",
                            fields:
                            [
                                ("Server", server.Name),
                                ("Metric", "CPU Usage"),
                                ("Current", $"{cpu:F1}% avg across {cores} cores (threshold > 80%)"),
                                ("Duration", cpuDurationText),
                            ],
                            note: "Please investigate the processes on this server."),
                        ct);

                    await _audit.LogAsync(
                        action: "ALERT_SENT",
                        category: "ALERT",
                        username: "system",
                        serverId: server.Id,
                        serverName: server.Name,
                        metadata: new
                        {
                            metric = "CPU", value = cpu, duration = cpuDurationText,
                            recipients = emails
                        },
                        ct: ct);

                    MarkAlertSent(server.Id, "CPU_HIGH");
                    record.LastAlertSentAt = now;
                    hasStateChanged = true;
                }
            }
            else
            {
                if (record.CurrentState == AlertState.Ok && record.LastAlertSentAt != null)
                {
                    record.CurrentState = AlertState.Critical;
                    hasStateChanged = true;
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
    // Agent connectivity
    // -------------------------------------------------------------------------

    public async Task EvaluateAgentAsync(Server server, bool isReachable, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var record = await _readRepo.Query()
            .FirstOrDefaultAsync(x => x.ServerId == server.Id && x.Metric == AlertMetric.Agent, ct);

        if (record == null)
        {
            record = new AlertRecord
            {
                ServerId         = server.Id,
                Metric           = AlertMetric.Agent,
                CurrentState     = isReachable ? AlertState.Ok : AlertState.Pending,
                LastStateChangedAt = now,
                HasEverBeenHealthy = isReachable
            };
            await _writeRepo.AddAsync(record, ct);
            await _writeRepo.SaveChangesAsync(ct);
            return;
        }

        bool isChanged = false;

        if (isReachable)
        {
            if (!record.HasEverBeenHealthy)
            {
                record.HasEverBeenHealthy = true;
                isChanged = true;
            }

            if (record.CurrentState == AlertState.Critical)
            {
                await _audit.LogAsync(
                    action: "ALERT_RECOVERED",
                    category: "ALERT",
                    username: "system",
                    serverId: server.Id,
                    serverName: server.Name,
                    metadata: new { metric = "AGENT" },
                    ct: ct);
            }

            if (record.CurrentState != AlertState.Ok)
            {
                record.CurrentState    = AlertState.Ok;
                record.LastStateChangedAt = now;
                record.LastAlertSentAt = null;
                isChanged = true;
            }
        }
        else
        {
            if (!record.HasEverBeenHealthy)
                return;

            if (record.CurrentState == AlertState.Ok)
            {
                record.CurrentState    = AlertState.Pending;
                record.LastStateChangedAt = now;
                isChanged = true;
            }
            else if (record.CurrentState == AlertState.Pending)
            {
                var downDuration = now - record.LastStateChangedAt;
                string durationText = downDuration.TotalMinutes >= 1
                    ? $"{(int)downDuration.TotalMinutes}m {downDuration.Seconds}s"
                    : $"{downDuration.Seconds}s";

                if (downDuration >= ServiceThreshold && CanSendAlert(server.Id, "AGENT_DOWN"))
                {
                    var emails = GetRecipientEmails(server);
                    await _notifier.SendAsync(
                        emails,
                        $"[ALERT] Agent Unreachable — {server.Name}",
                        FormatAlertBody(
                            title: "Agent Unreachable",
                            fields:
                            [
                                ("Server",   server.Name),
                                ("IP",       server.IpAddress),
                                ("Agent URL", server.AgentUrl),
                                ("Status",   "UNREACHABLE"),
                                ("Duration", durationText),
                            ],
                            note: "The monitoring agent on this server cannot be reached. Please check the server and agent status."),
                        ct);

                    await _audit.LogAsync(
                        action: "ALERT_SENT",
                        category: "ALERT",
                        username: "system",
                        serverId: server.Id,
                        serverName: server.Name,
                        metadata: new { metric = "AGENT", downDuration = durationText, recipients = emails },
                        ct: ct);

                    MarkAlertSent(server.Id, "AGENT_DOWN");
                    record.CurrentState    = AlertState.Critical;
                    record.LastAlertSentAt = now;
                    isChanged = true;
                }
            }
        }

        if (isChanged)
        {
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

        var now = DateTimeOffset.UtcNow;
        var record = existingRecords.FirstOrDefault(x =>
            x.Metric == AlertMetric.Service &&
            x.MetricKey == serviceName);

        if (record == null)
        {
            record = new AlertRecord
            {
                ServerId = server.Id,
                Metric = AlertMetric.Service,
                MetricKey = serviceName,
                CurrentState = isUp ? AlertState.Ok : AlertState.Pending,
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
                isChanged = true;
            }

            if (record.CurrentState == AlertState.Critical)
            {
                await _audit.LogAsync(
                    action: "ALERT_RECOVERED",
                    category: "ALERT",
                    username: "system",
                    serverId: server.Id,
                    serverName: server.Name,
                    metadata: new { metric = "SERVICE", service = serviceName },
                    ct: ct);
            }

            if (record.CurrentState != AlertState.Ok)
            {
                record.CurrentState = AlertState.Ok;
                record.LastStateChangedAt = now;
                record.LastAlertSentAt = null;
                isChanged = true;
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
            record.CurrentState = AlertState.Pending;
            record.LastStateChangedAt = now;
            isChanged = true;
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
                    $"[ALERT] Service Down — {server.Name}",
                    FormatAlertBody(
                        title: "Service Down",
                        fields:
                        [
                            ("Server", server.Name),
                            ("Service", serviceName),
                            ("Status", "DOWN"),
                            ("Duration", durationText),
                        ],
                        note: "Please investigate this service."),
                    ct);

                await _audit.LogAsync(
                    action: "ALERT_SENT",
                    category: "ALERT",
                    username: "system",
                    serverId: server.Id,
                    serverName: server.Name,
                    metadata: new
                        { metric = "SERVICE", service = serviceName, downDuration = durationText, recipients = emails },
                    ct: ct);

                MarkAlertSent(server.Id, alertType);
                record.CurrentState = AlertState.Critical;
                record.LastAlertSentAt = now;
                isChanged = true;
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

    private static string FormatAlertBody(string title, (string Label, string Value)[] fields, string note)
    {
        const string separator = "----------------------------------------";
        const int labelWidth = 10;

        var nl = Environment.NewLine;
        var body = new System.Text.StringBuilder();

        body.Append(separator).Append(nl);
        body.Append($"  {title}").Append(nl);
        body.Append(separator).Append(nl);
        body.Append(nl);

        foreach (var (label, value) in fields)
            body.Append($"  {label.PadRight(labelWidth)}: {value}").Append(nl);

        body.Append(nl);
        body.Append($"  {note}").Append(nl);
        body.Append(nl);
        body.Append(separator);

        return body.ToString();
    }
}