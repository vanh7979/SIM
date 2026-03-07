using Common.Application.Interfaces;
using Microsoft.EntityFrameworkCore;
using SIM.Domain.Entities;
using SIM.Domain.Enums;

namespace Common.Infrastructure.Services;

public class AlertEvaluator
{
    private readonly IReadRepository<AlertRecord> _readRepo;
    private readonly IWriteRepository<AlertRecord> _writeRepo;
    private readonly IAlertNotifier _notifier;
    private static readonly TimeSpan ServiceThreshold = TimeSpan.FromSeconds(30);

    public AlertEvaluator(IReadRepository<AlertRecord> readRepo, IWriteRepository<AlertRecord> writeRepo,
        IAlertNotifier notifier)
    {
        _readRepo = readRepo;
        _writeRepo = writeRepo;
        _notifier = notifier;
    }

    public async Task EvaluateCpuAsync(Server server, double cpu, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var record = await _readRepo.Query()
            .FirstOrDefaultAsync(x => x.ServerId == server.Id && x.Metric == AlertMetric.Cpu, ct);

        bool hasStateChanged = false;

        // 1. KHỞI TẠO 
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
            hasStateChanged = true;
        }
        else
        {
            if (cpu < 70)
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
                        await _notifier.SendAsync("RECOVERED: CPU Usage Normal", $"Server: {server.Name}{Environment.NewLine}" + $"Status: CPU has stabilized at {cpu:F1}% for the last {stableDuration.TotalSeconds:F0}s.",
                            ct);

                        record.LastAlertSentAt = null; 
                        hasStateChanged = true;
                    }
                }
            }
            else if (cpu >= 90)
            {
                if (record.CurrentState != AlertState.Critical)
                {
                    record.CurrentState = AlertState.Critical;
                    record.LastStateChangedAt = now;
                    hasStateChanged = true;
                }

                var highCpuDuration = now - record.LastStateChangedAt;
                if (highCpuDuration >= TimeSpan.FromSeconds(30) && record.LastAlertSentAt == null)
                {
                    await _notifier.SendAsync("ALERT: High CPU Usage Detected", $"Server: {server.Name}{Environment.NewLine}" + $"Status: CPU is at {cpu:F1}% (> 90%) for over {highCpuDuration.TotalSeconds:F0}s.{Environment.NewLine}" + $"Please check the processes on this server.",
                        ct);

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
            _writeRepo.Update(record);
            await _writeRepo.SaveChangesAsync(ct);
        }
    }

    public async Task EvaluateServiceAsync(
        Server server,
        string serviceName,
        bool isUp,
        List<AlertRecord> existingRecords,
        CancellationToken ct)
    {
        Console.WriteLine($"[DEBUG] Checking {serviceName} on {server.Name}: isUp = {isUp}");
        var now = DateTimeOffset.UtcNow;

        var record = existingRecords.FirstOrDefault(x =>
            x.Metric == AlertMetric.Service &&
            x.MetricKey == serviceName);

        // 1. Khởi tạo record nếu chưa có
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

        bool isChanged = false; // Biến cờ để theo dõi có cần Update DB không

        // ==========================
        // 🟢 XỬ LÝ KHI SERVICE UP
        // ==========================
        if (isUp)
        {
            // Cập nhật cờ Healthy nếu trước đó chưa có
            if (!record.HasEverBeenHealthy)
            {
                record.HasEverBeenHealthy = true;
                isChanged = true;
            }

            if (record.CurrentState == AlertState.Critical)
            {
                await _notifier.SendAsync(
                    "SERVICE RECOVERED",
                    $"{server.Name}: {serviceName} is back online",
                    ct);
            }

            // Nếu trạng thái hiện tại khác Ok thì cập nhật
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

        // ==========================
        // 🔴 XỬ LÝ KHI SERVICE DOWN
        // ==========================

        // Nếu chưa từng healthy → bỏ qua (tránh báo ảo khi mới add service)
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

            if (downDuration >= ServiceThreshold)
            {
                await _notifier.SendAsync("SERVICE DOWN", $"{server.Name}: {serviceName} down for {durationText}", ct);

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
}