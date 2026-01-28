using Common.Application.DTOs;

namespace Common.Application.Interfaces;

public interface IManagementAgentClient
{
    Task<List<ProcessDto>> GetProcessesAsync(string agentUrl);
}