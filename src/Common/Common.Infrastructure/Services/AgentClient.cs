using System.Net.Http.Json;
using Common.Application.DTOs;
using Common.Application.Interfaces;
using Common.Infrastructure.Configuration;
using Microsoft.Extensions.Options;

namespace Common.Infrastructure.Services;

public class AgentClient :
    IProcessAgentClient,
    IContainerAgentClient,
    ISystemServiceAgentClient,
    IFileAgentClient
{
    private readonly HttpClient _http;

    public AgentClient(HttpClient http, IOptions<AgentOptions> options)
    {
        _http = http;

        var key = options.Value.ApiKey;
        if (!string.IsNullOrEmpty(key))
            _http.DefaultRequestHeaders.TryAddWithoutValidation("X-AGENT-KEY", key);
    }

    // ── IProcessAgentClient ───────────────────────────────────────────────────

    public async Task<List<ProcessDto>> GetProcessesAsync(string agentUrl, CancellationToken ct)
    {
        return await _http.GetFromJsonAsync<List<ProcessDto>>(
            $"{agentUrl}/api/internal/processes", ct) ?? new();
    }

    public async Task<double> GetMaxCpuAsync(string agentUrl, CancellationToken ct)
    {
        var processes = await GetProcessesAsync(agentUrl, ct);
        return processes.Count == 0 ? 0 : processes.Max(p => p.Cpu);
    }

    public async Task<List<ServiceStatusDto>> GetServiceStatusesAsync(string agentUrl, CancellationToken ct)
    {
        var metrics = await _http.GetStringAsync($"{agentUrl}/metrics", ct);
        var result  = new List<ServiceStatusDto>();

        foreach (var line in metrics.Split('\n'))
        {
            if (!line.StartsWith("agent_service_up")) continue;

            var nameStart   = line.IndexOf("service=\"") + 9;
            var nameEnd     = line.IndexOf("\"", nameStart);
            var serviceName = line.Substring(nameStart, nameEnd - nameStart);
            var isUp        = line.TrimEnd().EndsWith(" 1");

            result.Add(new ServiceStatusDto { Name = serviceName, IsUp = isUp });
        }

        return result;
    }
    
    public async Task<bool> TestConnectionAsync(string agentUrl, CancellationToken ct)
    {
        try
        {
            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeoutCts.CancelAfter(TimeSpan.FromSeconds(5));

            var request = new HttpRequestMessage(HttpMethod.Get, $"{agentUrl.TrimEnd('/')}/metrics");

            var response = await _http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, timeoutCts.Token);

            return response.IsSuccessStatusCode;
        }
        catch (Exception)
        {
            return false;
        }
    }

    public async Task KillProcessAsync(string agentUrl, int pid, CancellationToken ct)
    {
        var response = await _http.PostAsJsonAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/processes/kill",
            new { pid },
            ct);

        await EnsureSuccessAsync(response, ct);
    }

    // ── IContainerAgentClient ─────────────────────────────────────────────────

    public async Task<List<ContainerDto>> GetContainersAsync(string agentUrl, CancellationToken ct)
    {
        var response = await _http.GetAsync(
            $"{agentUrl}/api/internal/docker/containers", ct);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<List<ContainerDto>>(cancellationToken: ct) ?? new();
    }

    public async Task<string> GetContainerLogsAsync(string agentUrl, string containerId, int tail, CancellationToken ct)
    {
        return await _http.GetStringAsync(
            $"{agentUrl}/api/internal/docker/containers/{containerId}/logs?tail={tail}", ct);
    }

    public async Task<bool> StartContainerAsync(string agentUrl, string containerId, CancellationToken ct)
    {
        var response = await _http.PostAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/containers/{containerId}/start", null, ct);
        return response.IsSuccessStatusCode;
    }

    public async Task<bool> StopContainerAsync(string agentUrl, string containerId, CancellationToken ct)
    {
        var response = await _http.PostAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/containers/{containerId}/stop", null, ct);
        return response.IsSuccessStatusCode;
    }

    public async Task<bool> RestartContainerAsync(string agentUrl, string containerId, CancellationToken ct)
    {
        var response = await _http.PostAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/containers/{containerId}/restart", null, ct);
        return response.IsSuccessStatusCode;
    }

    // ── ISystemServiceAgentClient ─────────────────────────────────────────────

    public async Task<List<SystemServiceDto>> GetSystemServicesAsync(string agentUrl, CancellationToken ct)
    {
        var response = await _http.GetAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/services", ct);
        if (!response.IsSuccessStatusCode) return new();

        var services = await response.Content
            .ReadFromJsonAsync<List<SystemServiceDto>>(cancellationToken: ct);

        return services?.Where(s => s.Name != "●").ToList() ?? new();
    }

    public async Task<string> GetSystemServiceLogsAsync(string agentUrl, string serviceName, int tail, CancellationToken ct)
    {
        var response = await _http.GetAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/services/{serviceName}/logs?tail={tail}", ct);
        return response.IsSuccessStatusCode
            ? await response.Content.ReadAsStringAsync(ct)
            : "Failed to fetch logs from Agent.";
    }

    public async Task<bool> StartSystemServiceAsync(string agentUrl, string serviceName, CancellationToken ct)
        => await SendServiceActionAsync(agentUrl, serviceName, "start", ct);

    public async Task<bool> StopSystemServiceAsync(string agentUrl, string serviceName, CancellationToken ct)
        => await SendServiceActionAsync(agentUrl, serviceName, "stop", ct);

    public async Task<bool> RestartSystemServiceAsync(string agentUrl, string serviceName, CancellationToken ct)
        => await SendServiceActionAsync(agentUrl, serviceName, "restart", ct);

    private async Task<bool> SendServiceActionAsync(string agentUrl, string serviceName, string action, CancellationToken ct)
    {
        var response = await _http.PostAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/services/{serviceName}/{action}", null, ct);
        return response.IsSuccessStatusCode;
    }

    // ── IFileAgentClient ──────────────────────────────────────────────────────

    public async Task<List<FileItemDto>> GetFilesAsync(string agentUrl, string path, CancellationToken ct)
    {
        var response = await _http.GetAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/files/list?path={Uri.EscapeDataString(path)}", ct);
        await EnsureSuccessAsync(response, ct);
        return await response.Content.ReadFromJsonAsync<List<FileItemDto>>(cancellationToken: ct) ?? new();
    }

    public async Task<string> ReadFileAsync(string agentUrl, string path, CancellationToken ct)
    {
        var response = await _http.GetAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/files/read?path={Uri.EscapeDataString(path)}", ct);
        await EnsureSuccessAsync(response, ct);
        var result = await response.Content.ReadFromJsonAsync<FileContentDto>(cancellationToken: ct);
        return result?.Content ?? string.Empty;
    }

    public async Task<bool> WriteFileAsync(string agentUrl, string path, string content, CancellationToken ct)
    {
        var response = await _http.PostAsJsonAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/files/write?path={Uri.EscapeDataString(path)}",
            new { content }, ct);
        await EnsureSuccessAsync(response, ct);
        return true;
    }

    public async Task<bool> CreateDirectoryAsync(string agentUrl, string path, CancellationToken ct)
    {
        var response = await _http.PostAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/files/mkdir?path={Uri.EscapeDataString(path)}", null, ct);
        await EnsureSuccessAsync(response, ct);
        return true;
    }

    public async Task<bool> DeleteItemAsync(string agentUrl, string path, CancellationToken ct)
    {
        var response = await _http.DeleteAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/files/delete?path={Uri.EscapeDataString(path)}", ct);
        await EnsureSuccessAsync(response, ct);
        return true;
    }

    public async Task<bool> RenameItemAsync(string agentUrl, string path, string newName, CancellationToken ct)
    {
        var response = await _http.PutAsJsonAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/files/rename?path={Uri.EscapeDataString(path)}",
            new { new_name = newName }, ct);
        await EnsureSuccessAsync(response, ct);
        return true;
    }

    private static async Task EnsureSuccessAsync(HttpResponseMessage response, CancellationToken ct)
    {
        if (!response.IsSuccessStatusCode)
        {
            var error = await response.Content.ReadAsStringAsync(ct);
            throw new InvalidOperationException($"Agent error ({(int)response.StatusCode}): {error}");
        }
    }
}
