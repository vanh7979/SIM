using Common.Application.DTOs;

namespace Common.Application.Interfaces;

public interface IAgentClient
{
    Task<List<ProcessDto>> GetProcessesAsync(string agentUrl, CancellationToken cancellationToken);
    Task<double> GetMaxCpuAsync(string agentUrl, CancellationToken cancellationToken);
    Task<List<ServiceStatusDto>> GetServiceStatusesAsync(string agentUrl, CancellationToken cancellationToken);
    
    Task<List<ContainerDto>> GetContainersAsync(string agentUrl, CancellationToken ct = default);
    Task<string> GetContainerLogsAsync(string agentUrl, string containerId, int tail = 50, CancellationToken ct = default);
    Task<bool> StartContainerAsync(string agentUrl, string containerId, CancellationToken ct);
    Task<bool> StopContainerAsync(string agentUrl, string containerId, CancellationToken ct);
    Task<bool> RestartContainerAsync(string agentUrl, string containerId, CancellationToken ct);
    Task<List<SystemServiceDto>> GetSystemServicesAsync(string agentUrl, CancellationToken ct);
    Task<string> GetSystemServiceLogsAsync(string agentUrl, string serviceName, int tail, CancellationToken ct);
    
    Task<bool> StartSystemServiceAsync(string agentUrl, string serviceName, CancellationToken ct);
    Task<bool> StopSystemServiceAsync(string agentUrl, string serviceName, CancellationToken ct);
    Task<bool> RestartSystemServiceAsync(string agentUrl, string serviceName, CancellationToken ct);
    
    Task<List<FileItemDto>> GetFilesAsync(string agentUrl, string path, CancellationToken ct);
    Task<string> ReadFileAsync(string agentUrl, string path, CancellationToken ct);
    Task<bool> WriteFileAsync(string agentUrl, string path, string content, CancellationToken ct);
    Task<bool> CreateDirectoryAsync(string agentUrl, string path, CancellationToken ct);
    Task<bool> DeleteItemAsync(string agentUrl, string path, CancellationToken ct);
    Task<bool> RenameItemAsync(string agentUrl, string path, string newName, CancellationToken ct);
}