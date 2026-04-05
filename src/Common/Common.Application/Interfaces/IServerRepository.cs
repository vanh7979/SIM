using SIM.Domain.Entities;

namespace Common.Application.Interfaces;

public interface IServerRepository
{
    Task<List<Server>> GetActiveAsync(CancellationToken ct);
    Task<Server?> GetWithAssignmentsAsync(Guid id, CancellationToken ct);
}