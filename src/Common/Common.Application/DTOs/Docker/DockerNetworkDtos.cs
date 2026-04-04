namespace Common.Application.DTOs.Docker;

public class DockerNetworkDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Driver { get; set; } = string.Empty;
    public string? Scope { get; set; }
    public bool Internal { get; set; }
    public string? Created { get; set; }
}
