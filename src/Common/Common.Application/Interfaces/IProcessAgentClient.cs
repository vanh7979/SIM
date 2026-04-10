using Common.Application.DTOs;

namespace Common.Application.Interfaces;

public interface IProcessAgentClient
{
    Task<List<ProcessDto>> GetProcessesAsync(string agentUrl, CancellationToken ct);
    Task<(double Cpu, int Cores)> GetAverageCpuAsync(string agentUrl, CancellationToken ct);

    /// <summary>Đọc Prometheus /metrics endpoint để lấy trạng thái các service (agent_service_up).</summary>
    Task<List<ServiceStatusDto>> GetServiceStatusesAsync(string agentUrl, CancellationToken ct);

    Task<bool> TestConnectionAsync(string agentUrl, CancellationToken ct);

    Task KillProcessAsync(string agentUrl, int pid, CancellationToken ct);
}
