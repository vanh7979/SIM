using Common.Application.DTOs;

namespace Common.Application.Interfaces;

public interface IContainerAgentClient
{
    Task<List<ContainerDto>> GetContainersAsync(string agentUrl, CancellationToken ct);
    Task<string> GetContainerLogsAsync(string agentUrl, string containerId, int tail, CancellationToken ct);
    Task<bool> StartContainerAsync(string agentUrl, string containerId, CancellationToken ct);
    Task<bool> StopContainerAsync(string agentUrl, string containerId, CancellationToken ct);
    Task<bool> RestartContainerAsync(string agentUrl, string containerId, CancellationToken ct);
}
