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
    public ICollection<ServerAssignment>    Assignments       { get; init; } = new List<ServerAssignment>();
    public ICollection<AuditLog>            AuditLogs         { get; set; }  = new List<AuditLog>();
    public ICollection<UserServerPermission> ServerPermissions { get; init; } = new List<UserServerPermission>();
}
