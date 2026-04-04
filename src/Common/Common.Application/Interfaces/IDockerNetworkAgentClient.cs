using Common.Application.DTOs.Docker;

namespace Common.Application.Interfaces;

public interface IDockerNetworkAgentClient
{
    Task<List<DockerNetworkDto>> GetNetworksAsync(string agentUrl, CancellationToken ct);
    Task<DockerNetworkDto> CreateNetworkAsync(string agentUrl, string name, string driver, CancellationToken ct);
    Task<string> DeleteNetworkAsync(string agentUrl, string id, CancellationToken ct);
}
