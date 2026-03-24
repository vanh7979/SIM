using Common.Application.DTOs;

namespace Common.Application.Interfaces;

public interface ISystemServiceAgentClient
{
    Task<List<SystemServiceDto>> GetSystemServicesAsync(string agentUrl, CancellationToken ct);
    Task<string> GetSystemServiceLogsAsync(string agentUrl, string serviceName, int tail, CancellationToken ct);
    Task<bool> StartSystemServiceAsync(string agentUrl, string serviceName, CancellationToken ct);
    Task<bool> StopSystemServiceAsync(string agentUrl, string serviceName, CancellationToken ct);
    Task<bool> RestartSystemServiceAsync(string agentUrl, string serviceName, CancellationToken ct);
}
