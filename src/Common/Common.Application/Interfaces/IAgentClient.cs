using Common.Application.DTOs;

namespace Common.Application.Interfaces;

public interface IAgentClient
{
    Task<List<ProcessDto>> GetProcessesAsync(string agentUrl, CancellationToken cancellationToken);
    Task<double> GetMaxCpuAsync(string agentUrl, CancellationToken cancellationToken);
    Task<List<ServiceStatusDto>> GetServiceStatusesAsync(string agentUrl, CancellationToken cancellationToken);
    
    Task<List<ContainerDto>> GetContainersAsync(string agentUrl, CancellationToken ct = default);
    Task<bool> ControlContainerAsync(string agentUrl, string containerId, string action, CancellationToken ct = default);
    Task<string> GetContainerLogsAsync(string agentUrl, string containerId, int tail = 50, CancellationToken ct = default);
}