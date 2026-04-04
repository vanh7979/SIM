namespace Common.Application.DTOs.Docker;

public class DockerVolumeDto
{
    public string Name { get; set; } = string.Empty;
    public string Driver { get; set; } = string.Empty;
    public string Mountpoint { get; set; } = string.Empty;
    public string? Created { get; set; }
    public string? Scope { get; set; }
}
