namespace Common.Application.DTOs.Docker;

public class AgentRedeployStartDto
{
    public string Status        { get; set; } = string.Empty;
    public string JobId         { get; set; } = string.Empty;
    public string ContainerName { get; set; } = string.Empty;
}

public class AgentJobStatusDto
{
    public string  Status { get; set; } = string.Empty;
    public string? Error  { get; set; }
    public object? Result { get; set; }
}

public class AgentContainerStatusDto
{
    public string  Name      { get; set; } = string.Empty;
    public string  Status    { get; set; } = string.Empty;
    public string  Health    { get; set; } = string.Empty;
    public int     ExitCode  { get; set; }
    public string? Error     { get; set; }
    public string? StartedAt { get; set; }
    public string? Image     { get; set; }
}
