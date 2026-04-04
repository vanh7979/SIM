using Common.Application.DTOs.Docker;

namespace Common.Application.Interfaces;

public interface IDockerComposeAgentClient
{
    Task<List<string>> GetComposeServicesAsync(string agentUrl, string filePath, CancellationToken ct);
    Task<DockerComposeResultDto> RunComposeAsync(string agentUrl, string filePath, string? serviceName, CancellationToken ct);
}
