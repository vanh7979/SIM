namespace SIM.Domain.Entities;

public class Server
{
    public Guid Id { get; init; }

    public string Name { get; set; } = null!;        
    public string IpAddress { get; set; } = null!;   
    public string Role { get; set; } = null!;        
    public string JobName { get; set; } = null!;     
    public bool IsActive { get; set; } = true;
    public string InternalIp { get; set; } = string.Empty;
    public int AgentPort { get; set; }
    public string AgentUrl { get; set; } = null!;
    public ICollection<ServerAssignment>     Assignments       { get; set; }  = new List<ServerAssignment>();
    public ICollection<AuditLog>             AuditLogs         { get; set; }  = new List<AuditLog>();
    public ICollection<UserServerPermission> UserPermissions   { get; set; }  = new List<UserServerPermission>();
}
