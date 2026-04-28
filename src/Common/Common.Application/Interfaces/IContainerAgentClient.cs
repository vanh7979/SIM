using Common.Application.DTOs;
using Common.Application.DTOs.Docker;

namespace Common.Application.Interfaces;

public interface IContainerAgentClient
{
    Task<List<ContainerDto>> GetContainersAsync(string agentUrl, CancellationToken ct);
    Task<List<ContainerDto>> GetContainersWithStatsAsync(string agentUrl, CancellationToken ct);
    Task<string> GetContainerLogsAsync(string agentUrl, string containerId, int tail, CancellationToken ct);
    Task<bool> StartContainerAsync(string agentUrl, string containerId, CancellationToken ct);
    Task<bool> StopContainerAsync(string agentUrl, string containerId, CancellationToken ct);
    Task<bool> RestartContainerAsync(string agentUrl, string containerId, CancellationToken ct);
    Task<bool> KillContainerAsync(string agentUrl, string containerId, CancellationToken ct);
    Task<DockerContainerInspectDto> InspectContainerAsync(string agentUrl, string containerId, CancellationToken ct);
    Task<DockerContainerStatsDto> GetContainerStatsAsync(string agentUrl, string containerId, CancellationToken ct);
    Task<DockerRedeployResultDto> RedeployContainerAsync(string agentUrl, string containerName, string imageName, CancellationToken ct);
    Task<AgentRedeployStartDto> StartRedeployAsync(string agentUrl, string containerName, string imageName, CancellationToken ct);
    Task<AgentJobStatusDto> GetAgentJobAsync(string agentUrl, string jobId, CancellationToken ct);
    Task<AgentContainerStatusDto> GetContainerStatusAsync(string agentUrl, string containerName, CancellationToken ct);
    Task<string> DeleteContainerAsync(string agentUrl, string containerId, bool force, CancellationToken ct);
}
