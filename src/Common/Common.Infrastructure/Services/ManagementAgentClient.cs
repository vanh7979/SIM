using System.Net.Http.Json;
using Common.Application.DTOs;
using Common.Application.Interfaces;

namespace Common.Infrastructure.Services;

public class ManagementAgentClient : IManagementAgentClient
{
    private readonly HttpClient _http;

    public ManagementAgentClient(HttpClient http)
    {
        _http = http;
    }

    public async Task<List<ProcessDto>> GetProcessesAsync(string agentUrl)
    {
        return await _http.GetFromJsonAsync<List<ProcessDto>>(
            $"{agentUrl}/api/internal/processes"
        ) ?? new();
    }
}