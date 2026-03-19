namespace SIM.Domain.Entities;

public class User
{
    public Guid Id { get; init; }
    public string Username { get; init; } = null!;
    public string PasswordHash { get; set; } = null!;
    public string FullName { get; init; } = null!;
    public string Role { get; init; } = null!; 
    public bool IsActive { get; init; } = true;
    public ICollection<ServerAssignment> Assignments { get; init; } = new List<ServerAssignment>();
}
