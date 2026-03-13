using System.Net.Http.Json;
using Common.Application.DTOs;
using Common.Application.Interfaces;
using Microsoft.Extensions.Configuration;

namespace Common.Infrastructure.Services;

public class AgentClient : IAgentClient
{
    private readonly HttpClient _http;

    public AgentClient(HttpClient http, IConfiguration config)
    {
        _http = http;
        
        var key = config["Agent:ApiKey"];
        if (!string.IsNullOrEmpty(key))
        {
            _http.DefaultRequestHeaders.TryAddWithoutValidation("X-AGENT-KEY", key);
        }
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
        var request = new HttpRequestMessage(HttpMethod.Get, $"{agentUrl}/api/internal/docker/containers");    
        var response = await _http.SendAsync(request, ct);
        
        response.EnsureSuccessStatusCode();

        return await response.Content.ReadFromJsonAsync<List<ContainerDto>>(cancellationToken: ct) ?? new();
    }

    public async Task<string> GetContainerLogsAsync(string agentUrl, string containerId, int tail = 50, CancellationToken ct = default)
    {
        return await _http.GetStringAsync(
            $"{agentUrl}/api/internal/docker/containers/{containerId}/logs?tail={tail}", 
            ct);
    }
    
    public async Task<bool> StartContainerAsync(string agentUrl, string containerId, CancellationToken ct)
    {
        var response = await _http.PostAsync($"{agentUrl.TrimEnd('/')}/api/internal/docker/containers/{containerId}/start", null, ct);
        return response.IsSuccessStatusCode;
    }
    
    public async Task<bool> StopContainerAsync(string agentUrl, string containerId, CancellationToken ct)
    {
        var response = await _http.PostAsync($"{agentUrl.TrimEnd('/')}/api/internal/docker/containers/{containerId}/stop", null, ct);
        return response.IsSuccessStatusCode;
    }

    public async Task<bool> RestartContainerAsync(string agentUrl, string containerId, CancellationToken ct)
    {
        var response = await _http.PostAsync($"{agentUrl.TrimEnd('/')}/api/internal/docker/containers/{containerId}/restart", null, ct);
        return response.IsSuccessStatusCode;
    }
    
    public async Task<List<SystemServiceDto>> GetSystemServicesAsync(string agentUrl, CancellationToken ct)
    {
        var response = await _http.GetAsync($"{agentUrl.TrimEnd('/')}/api/internal/services", ct);
        if (!response.IsSuccessStatusCode) return new List<SystemServiceDto>();

        var services = await response.Content.ReadFromJsonAsync<List<SystemServiceDto>>(cancellationToken: ct);
    
        return services?.Where(s => s.Name != "●").ToList() ?? new List<SystemServiceDto>();
    }

    private async Task<bool> SendServiceAction(
        string agentUrl,
        string serviceName,
        string action,
        CancellationToken ct)
    {
        var url = $"{agentUrl.TrimEnd('/')}/api/internal/services/{serviceName}/{action}";

        var response = await _http.PostAsync(url, null, ct);

        return response.IsSuccessStatusCode;
    }

    public async Task<string> GetSystemServiceLogsAsync(string agentUrl, string serviceName, int tail, CancellationToken ct)
    {
        var response = await _http.GetAsync($"{agentUrl.TrimEnd('/')}/api/internal/services/{serviceName}/logs?tail={tail}", ct);
        if (!response.IsSuccessStatusCode) return "Failed to fetch logs from Agent.";

        return await response.Content.ReadAsStringAsync(ct);
    }
    
    public async Task<bool> StartSystemServiceAsync(string agentUrl, string serviceName, CancellationToken ct)
    {
        return await SendServiceAction(agentUrl, serviceName, "start", ct);
    }

    public async Task<bool> StopSystemServiceAsync(string agentUrl, string serviceName, CancellationToken ct)
    {
        return await SendServiceAction(agentUrl, serviceName, "stop", ct);
    }

    public async Task<bool> RestartSystemServiceAsync(string agentUrl, string serviceName, CancellationToken ct)
    {
        return await SendServiceAction(agentUrl, serviceName, "restart", ct);
    }
}