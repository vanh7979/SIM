namespace SIM.Domain.Entities;

public class User
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public string Username { get; init; } = null!;
    public string PasswordHash { get; set; } = null!;
    public string FullName { get; set; } = null!;
    public string Email { get; set; } = null!;
    public string Role { get; set; } = "User";
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; init; } = DateTime.UtcNow;
    public double? CpuThreshold { get; set; }
    public double? MemoryThreshold { get; set; }
    public ICollection<ServerAssignment> Assignments { get; init; } = new List<ServerAssignment>();
    public ICollection<AuditLog> AuditLogs { get; set; } = new List<AuditLog>();
}
