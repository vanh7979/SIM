namespace Common.Application.DTOs;

public class ServerDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string IpAddress { get; set; } = string.Empty;
    public string InternalIp { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public string JobName { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public int AgentPort { get; set; }
    public string AgentUrl { get; set; } = string.Empty;
    public List<ServerAssignmentDto> Assignments { get; set; } = [];
}

public class ServerAssignmentDto
{
    public Guid UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
}