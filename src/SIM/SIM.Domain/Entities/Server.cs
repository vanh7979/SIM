namespace SIM.Domain.Entities;

public class Server
{
    public Guid Id { get; init; }

    public string Name { get; init; } = null!;        
    public string IpAddress { get; init; } = null!;   
    public string Role { get; init; } = null!;        
    public string JobName { get; init; } = null!;     
    public bool IsActive { get; init; } = true;
    public string AgentUrl { get; set; } = null!;
    public ICollection<ServerAssignment> Assignments { get; init; } = new List<ServerAssignment>();
}
