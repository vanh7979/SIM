using Common.Application.DTOs.Docker;

namespace Common.Application.Interfaces;

public interface IDockerVolumeAgentClient
{
    Task<List<DockerVolumeDto>> GetVolumesAsync(string agentUrl, CancellationToken ct);
    Task<DockerVolumeDto> CreateVolumeAsync(string agentUrl, string name, CancellationToken ct);
    Task<string> DeleteVolumeAsync(string agentUrl, string name, CancellationToken ct);
}
