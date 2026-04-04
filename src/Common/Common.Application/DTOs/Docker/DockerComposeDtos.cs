namespace Common.Application.DTOs.Docker;

public class DockerComposeResultDto
{
    public bool Success { get; set; }
    public int ExitCode { get; set; }
    public string Stdout { get; set; } = string.Empty;
    public string Stderr { get; set; } = string.Empty;
    public string CommandExecuted { get; set; } = string.Empty;
}
