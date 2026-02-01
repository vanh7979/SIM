using SIM.Domain.Entities;
using SIM.Domain.Enums;

namespace Common.Application.Interfaces;

public interface IAlertStateRepository
{
    Task<AlertRecord?> GetAsync(Guid serverId, AlertMetric metric, CancellationToken ct);
    Task SaveAsync(AlertRecord record, CancellationToken ct);
}