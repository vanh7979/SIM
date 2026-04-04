using Common.Application.DTOs.Docker;

namespace Common.Application.Interfaces;

public interface IDockerImageAgentClient
{
    Task<List<DockerImageDto>> GetImagesAsync(string agentUrl, CancellationToken ct);
    Task<DockerPulledImageDto> PullImageAsync(string agentUrl, string imageName, CancellationToken ct);
    Task<string> DeleteImageAsync(string agentUrl, string imageId, bool force, CancellationToken ct);
}
