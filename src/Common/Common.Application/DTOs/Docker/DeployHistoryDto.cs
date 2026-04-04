namespace Common.Application.DTOs.Docker;

public class DeployHistoryDto
{
    public Guid Id { get; set; }
    public Guid ServerId { get; set; }
    public string FilePath { get; set; } = string.Empty;
    public string? ServiceName { get; set; }
    public string? ImageName { get; set; }
    public string ExecutedBy { get; set; } = string.Empty;
    public DateTimeOffset ExecutedAt { get; set; }
    public bool Success { get; set; }
    public int ExitCode { get; set; }
    public string? Stdout { get; set; }
    public string? Stderr { get; set; }
}
