using System.Net.Http.Json;
using Common.Application.DTOs;
using Common.Application.Interfaces;
using Microsoft.Extensions.Configuration;

namespace Common.Infrastructure.Services;

public class AgentClient : IAgentClient
{
    private readonly HttpClient _http;
    private readonly string _apiKey;

    public AgentClient(HttpClient http, IConfiguration config)
    {
        _http = http;
        
        var key = config["Agent:ApiKey"];
        if (!string.IsNullOrEmpty(key))
        {
            _http.DefaultRequestHeaders.TryAddWithoutValidation("X-AGENT-KEY", key);
        }
        _apiKey = config["Agent:ApiKey"] ?? string.Empty;
    }

    public async Task<List<ProcessDto>> GetProcessesAsync(string agentUrl, CancellationToken ct)
    {
        return await _http.GetFromJsonAsync<List<ProcessDto>>(
            $"{agentUrl}/api/internal/processes", ct
        ) ?? new();
    }
    
    public async Task<double> GetMaxCpuAsync(string agentUrl, CancellationToken ct)
    {
        var processes = await GetProcessesAsync(agentUrl, ct);

        return processes.Count == 0
            ? 0
            : processes.Max(p => p.Cpu);
    }
    
    public async Task<List<ServiceStatusDto>> GetServiceStatusesAsync(string agentUrl, CancellationToken ct)
    {
        var metrics = await _http.GetStringAsync($"{agentUrl}/metrics", ct);

        var result = new List<ServiceStatusDto>();

        foreach (var line in metrics.Split('\n'))
        {
            if (!line.StartsWith("agent_service_up"))
                continue;

            var nameStart = line.IndexOf("service=\"") + 9;
            var nameEnd = line.IndexOf("\"", nameStart);
            var serviceName = line.Substring(nameStart, nameEnd - nameStart);

            var value = line.EndsWith(" 1");

            result.Add(new ServiceStatusDto
            {
                Name = serviceName,
                IsUp = value
            });
        }

        return result;
    }
    
    public async Task<List<ContainerDto>> GetContainersAsync(string agentUrl, CancellationToken ct = default)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, $"{agentUrl}/api/internal/docker/containers");        var response = await _http.SendAsync(request, ct);
        
        response.EnsureSuccessStatusCode();

        return await response.Content.ReadFromJsonAsync<List<ContainerDto>>(cancellationToken: ct) ?? new();
    }

    public async Task<bool> ControlContainerAsync(string agentUrl, string containerId, string action, CancellationToken ct = default)
    {
        var response = await _http.PostAsync(
            $"{agentUrl}/api/internal/docker/containers/{containerId}/{action}", 
            null, 
            ct);
            
        return response.IsSuccessStatusCode; 
    }

    public async Task<string> GetContainerLogsAsync(string agentUrl, string containerId, int tail = 50, CancellationToken ct = default)
    {
        return await _http.GetStringAsync(
            $"{agentUrl}/api/internal/docker/containers/{containerId}/logs?tail={tail}", 
            ct);
    }
}