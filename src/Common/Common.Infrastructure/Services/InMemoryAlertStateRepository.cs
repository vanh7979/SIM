using System.Collections.Concurrent;
using Common.Application.Interfaces;
using SIM.Domain.Entities;
using SIM.Domain.Enums;

namespace Common.Infrastructure.Services;

public class InMemoryAlertStateRepository : IAlertStateRepository
{
    private static readonly ConcurrentDictionary<string, AlertRecord> _store = new();

    private static string BuildKey(Guid serverId, AlertMetric metric)
        => $"{serverId}:{metric}";

    public Task<AlertRecord?> GetAsync(Guid serverId, AlertMetric metric, CancellationToken ct)
    {
        _store.TryGetValue(BuildKey(serverId, metric), out var record);
        return Task.FromResult(record);
    }

    public Task SaveAsync(AlertRecord record, CancellationToken ct)
    {
        _store[BuildKey(record.ServerId, record.Metric)] = record;
        return Task.CompletedTask;
    }
}