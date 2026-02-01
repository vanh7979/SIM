using Common.Application.Interfaces;
using SIM.Domain.Entities;
using SIM.Domain.Enums;

namespace Common.Infrastructure.Services;

public class AlertEvaluator
{
    private readonly IAlertStateRepository _repo;
    private readonly IAlertNotifier _notifier;

    public AlertEvaluator(IAlertStateRepository repo, IAlertNotifier notifier)
    {
        _repo = repo;
        _notifier = notifier;
    }

    public async Task EvaluateCpuAsync(
        Server server,
        double cpu,
        CancellationToken ct)
    {
        var record = await _repo.GetAsync(server.Id, AlertMetric.Cpu, ct) ?? new AlertRecord
        {
            ServerId = server.Id,
            Metric = AlertMetric.Cpu,
            CurrentState = AlertState.Ok,
            LastStateChangedAt = DateTimeOffset.UtcNow
        };

        var now = DateTimeOffset.UtcNow;

        if (cpu < 70)
        {
            if (record.CurrentState == AlertState.Critical && record.LastAlertSentAt != null)
            {
                await _notifier.SendAsync("CPU RECOVERED", $"{server.Name} CPU back to normal ({cpu:F1}%)", ct);
            }

            if (record.CurrentState != AlertState.Ok)
            {
                record.CurrentState = AlertState.Ok;
                record.LastAlertSentAt = null;
                record.LastStateChangedAt = now;

                await _repo.SaveAsync(record, ct);
            }

            return;
        }

        if (cpu >= 90)
        {
            if (record.CurrentState != AlertState.Critical)
            {
                record.CurrentState = AlertState.Critical;
                record.LastStateChangedAt = now;
                await _repo.SaveAsync(record, ct);
                return;
            }

            var duration = now - record.LastStateChangedAt;

            if (duration >= TimeSpan.FromSeconds(30)
                && record.LastAlertSentAt == null)
            {
                await _notifier.SendAsync("CPU ALERT", $"{server.Name} CPU > 90% for {duration.TotalSeconds:F0}s", ct);

                record.LastAlertSentAt = now;
                await _repo.SaveAsync(record, ct);
            }

        }
    }
}