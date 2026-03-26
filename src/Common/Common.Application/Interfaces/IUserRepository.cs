using SIM.Domain.Entities;

namespace Common.Application.Interfaces;

public interface IUserRepository : IReadRepository<User>
{
    /// <summary>Returns the user with Assignments eagerly loaded, or null if not found.</summary>
    Task<User?> GetWithAssignmentsAsync(Guid id, CancellationToken ct = default);
}
