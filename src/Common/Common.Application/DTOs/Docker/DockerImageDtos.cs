namespace Common.Application.DTOs.Docker;

public class DockerImageDto
{
    public string Id { get; set; } = string.Empty;
    public string FullId { get; set; } = string.Empty;
    public List<string> Tags { get; set; } = [];
    public long Size { get; set; }
    public string Created { get; set; } = string.Empty;
}

public class DockerPulledImageDto
{
    public string Id { get; set; } = string.Empty;
    public List<string> Tags { get; set; } = [];
    public long Size { get; set; }
}
