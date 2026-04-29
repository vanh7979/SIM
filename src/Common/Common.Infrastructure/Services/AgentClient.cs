using System.Net.Http.Json;
using System.Text.Json;
using Common.Application.DTOs;
using Common.Application.DTOs.Docker;
using Common.Application.Interfaces;
using Common.Infrastructure.Configuration;
using Microsoft.Extensions.Options;

namespace Common.Infrastructure.Services;

public class AgentClient :
    IProcessAgentClient,
    IContainerAgentClient,
    ISystemServiceAgentClient,
    IFileAgentClient,
    IDockerImageAgentClient,
    IDockerVolumeAgentClient,
    IDockerNetworkAgentClient,
    IDockerComposeAgentClient
{
    private static readonly JsonSerializerOptions SnakeCase = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
    };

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
            $"{agentUrl}/api/internal/processes", SnakeCase, ct) ?? new();
    }

    public async Task<(double Cpu, int Cores)> GetAverageCpuAsync(string agentUrl, CancellationToken ct)
    {
        var metrics = await _http.GetStringAsync($"{agentUrl}/metrics", ct);

        double? cpuPercent = null;
        int cores = 1;

        foreach (var line in metrics.Split('\n'))
        {
            if (line.StartsWith("agent_system_cpu_percent "))
            {
                var valStr = line["agent_system_cpu_percent ".Length..].Trim();
                if (double.TryParse(valStr, System.Globalization.NumberStyles.Float,
                        System.Globalization.CultureInfo.InvariantCulture, out double pct))
                    cpuPercent = pct;
            }
            else if (line.StartsWith("agent_system_cpu_cores "))
            {
                var valStr = line["agent_system_cpu_cores ".Length..].Trim();
                if (int.TryParse(valStr, out int parsedCores) && parsedCores > 0)
                    cores = parsedCores;
            }
        }

        if (cpuPercent.HasValue)
            return (Math.Round(cpuPercent.Value, 2), cores);

        // Fallback for older agents: max process CPU / cpu_cores
        var processes = await GetProcessesAsync(agentUrl, ct);
        if (processes.Count == 0) return (0, cores);

        double maxCpuRaw = processes.Max(p => p.Cpu);
        return (Math.Round(maxCpuRaw / cores, 2), cores);
    }

    public async Task<List<ServiceStatusDto>> GetServiceStatusesAsync(string agentUrl, CancellationToken ct)
    {
        var metrics = await _http.GetStringAsync($"{agentUrl}/metrics", ct);
        var result  = new List<ServiceStatusDto>();

        foreach (var line in metrics.Split('\n'))
        {
            if (!line.StartsWith("agent_service_running{")) continue;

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
        return await response.Content.ReadFromJsonAsync<List<ContainerDto>>(SnakeCase, ct) ?? new();
    }

    public async Task<List<ContainerDto>> GetContainersWithStatsAsync(string agentUrl, CancellationToken ct)
    {
        var response = await _http.GetAsync(
            $"{agentUrl}/api/internal/docker/containers/stats/all", ct);
        if (response.StatusCode == System.Net.HttpStatusCode.NotFound)
            return await GetContainersAsync(agentUrl, ct);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<List<ContainerDto>>(SnakeCase, ct) ?? new();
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

    public async Task<bool> KillContainerAsync(string agentUrl, string containerId, CancellationToken ct)
    {
        var response = await _http.PostAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/containers/{containerId}/kill", null, ct);
        return response.IsSuccessStatusCode;
    }

    public async Task<DockerContainerInspectDto> InspectContainerAsync(string agentUrl, string containerId, CancellationToken ct)
    {
        var response = await _http.GetAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/containers/{containerId}/inspect", ct);
        await EnsureSuccessAsync(response, ct);
        return await response.Content.ReadFromJsonAsync<DockerContainerInspectDto>(SnakeCase, ct) ?? new();
    }

    public async Task<DockerContainerStatsDto> GetContainerStatsAsync(string agentUrl, string containerId, CancellationToken ct)
    {
        var response = await _http.GetAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/containers/{containerId}/stats", ct);
        await EnsureSuccessAsync(response, ct);
        return await response.Content.ReadFromJsonAsync<DockerContainerStatsDto>(SnakeCase, ct) ?? new();
    }

    public async Task<AgentRedeployStartDto> StartRedeployAsync(string agentUrl, string containerName, string imageName, CancellationToken ct)
    {
        var response = await _http.PostAsJsonAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/containers/redeploy",
            new { container_name = containerName, image_name = imageName },
            ct);
        await EnsureSuccessAsync(response, ct);
        return await response.Content.ReadFromJsonAsync<AgentRedeployStartDto>(SnakeCase, ct) ?? new();
    }

    public async Task<AgentJobStatusDto> GetAgentJobAsync(string agentUrl, string jobId, CancellationToken ct)
    {
        var response = await _http.GetAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/jobs/{Uri.EscapeDataString(jobId)}", ct);
        await EnsureSuccessAsync(response, ct);
        return await response.Content.ReadFromJsonAsync<AgentJobStatusDto>(SnakeCase, ct) ?? new();
    }

    public async Task<AgentContainerStatusDto> GetContainerStatusAsync(string agentUrl, string containerName, CancellationToken ct)
    {
        var response = await _http.GetAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/containers/{Uri.EscapeDataString(containerName)}/status", ct);
        await EnsureSuccessAsync(response, ct);
        return await response.Content.ReadFromJsonAsync<AgentContainerStatusDto>(SnakeCase, ct) ?? new();
    }

    public async Task<string> DeleteContainerAsync(string agentUrl, string containerId, bool force, CancellationToken ct)
    {
        var response = await _http.DeleteAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/containers/{Uri.EscapeDataString(containerId)}?force={force}", ct);
        await EnsureSuccessAsync(response, ct);
        var result = await response.Content.ReadFromJsonAsync<MessageResult>(SnakeCase, ct);
        return result?.Message ?? string.Empty;
    }

    public async Task<DockerRedeployResultDto> RedeployContainerAsync(string agentUrl, string containerName, string imageName, CancellationToken ct)
    {
        try
        {
            var response = await _http.PostAsJsonAsync(
                $"{agentUrl.TrimEnd('/')}/api/internal/docker/containers/redeploy",
                new { container_name = containerName, image_name = imageName },
                ct);
            await EnsureSuccessAsync(response, ct);
            return await response.Content.ReadFromJsonAsync<DockerRedeployResultDto>(SnakeCase, ct) ?? new();
        }
        catch (HttpRequestException ex) when (ex.InnerException is System.IO.IOException)
        {
            // Agent restarted itself (self-redeploy) — connection dropped mid-request.
            // The redeploy succeeded; the agent will be back shortly.
            return new DockerRedeployResultDto
            {
                ContainerName = containerName,
                Image         = imageName,
                Status        = "restarted",
            };
        }
    }

    // ── ISystemServiceAgentClient ─────────────────────────────────────────────

    public async Task<List<SystemServiceDto>> GetSystemServicesAsync(string agentUrl, CancellationToken ct)
    {
        try
        {
            var response = await _http.GetAsync(
                $"{agentUrl.TrimEnd('/')}/api/internal/services", ct);
            if (!response.IsSuccessStatusCode) return new();

            var services = await response.Content
                .ReadFromJsonAsync<List<SystemServiceDto>>(SnakeCase, ct);

            return services?.Where(s => s.Name != "●").ToList() ?? new();
        }
        catch (HttpRequestException)
        {
            return new();
        }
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
        return await response.Content.ReadFromJsonAsync<List<FileItemDto>>(SnakeCase, ct) ?? new();
    }

    public async Task<string> ReadFileAsync(string agentUrl, string path, CancellationToken ct)
    {
        var response = await _http.GetAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/files/read?path={Uri.EscapeDataString(path)}", ct);
        await EnsureSuccessAsync(response, ct);
        var result = await response.Content.ReadFromJsonAsync<FileContentDto>(SnakeCase, ct);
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

    public async Task<Stream> DownloadFileAsync(string agentUrl, string path, CancellationToken ct)
    {
        var response = await _http.GetAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/files/download?path={Uri.EscapeDataString(path)}",
            HttpCompletionOption.ResponseHeadersRead, ct);
        await EnsureSuccessAsync(response, ct);
        return await response.Content.ReadAsStreamAsync(ct);
    }

    public async Task<long> UploadFileAsync(string agentUrl, string path, Stream content, string fileName, CancellationToken ct)
    {
        using var form = new MultipartFormDataContent();
        using var streamContent = new StreamContent(content);
        form.Add(streamContent, "file", fileName);

        var response = await _http.PostAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/files/upload?path={Uri.EscapeDataString(path)}",
            form, ct);
        await EnsureSuccessAsync(response, ct);

        var result = await response.Content.ReadFromJsonAsync<UploadResult>(SnakeCase, ct);
        return result?.Size ?? 0;
    }

    // ── IDockerImageAgentClient ───────────────────────────────────────────────

    public async Task<List<DockerImageDto>> GetImagesAsync(string agentUrl, CancellationToken ct)
    {
        var response = await _http.GetAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/images", ct);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<List<DockerImageDto>>(SnakeCase, ct) ?? new();
    }

    public async Task<DockerPulledImageDto> PullImageAsync(string agentUrl, string imageName, CancellationToken ct)
    {
        var response = await _http.PostAsJsonAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/images/pull",
            new { image_name = imageName },
            ct);
        await EnsureSuccessAsync(response, ct);
        return await response.Content.ReadFromJsonAsync<DockerPulledImageDto>(SnakeCase, ct) ?? new();
    }

    public async Task<string> DeleteImageAsync(string agentUrl, string imageId, bool force, CancellationToken ct)
    {
        var response = await _http.DeleteAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/images/{Uri.EscapeDataString(imageId)}?force={force}", ct);
        await EnsureSuccessAsync(response, ct);
        var result = await response.Content.ReadFromJsonAsync<MessageResult>(SnakeCase, ct);
        return result?.Message ?? string.Empty;
    }

    // ── IDockerVolumeAgentClient ──────────────────────────────────────────────

    public async Task<List<DockerVolumeDto>> GetVolumesAsync(string agentUrl, CancellationToken ct)
    {
        var response = await _http.GetAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/volumes", ct);
        if (!response.IsSuccessStatusCode) return new();
        return await response.Content.ReadFromJsonAsync<List<DockerVolumeDto>>(SnakeCase, ct) ?? new();
    }

    public async Task<DockerVolumeDto> CreateVolumeAsync(string agentUrl, string name, CancellationToken ct)
    {
        var response = await _http.PostAsJsonAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/volumes",
            new { name },
            ct);
        await EnsureSuccessAsync(response, ct);
        return await response.Content.ReadFromJsonAsync<DockerVolumeDto>(SnakeCase, ct) ?? new();
    }

    public async Task<string> DeleteVolumeAsync(string agentUrl, string name, CancellationToken ct)
    {
        var response = await _http.DeleteAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/volumes/{Uri.EscapeDataString(name)}", ct);
        await EnsureSuccessAsync(response, ct);
        var result = await response.Content.ReadFromJsonAsync<MessageResult>(SnakeCase, ct);
        return result?.Message ?? string.Empty;
    }

    // ── IDockerNetworkAgentClient ─────────────────────────────────────────────

    public async Task<List<DockerNetworkDto>> GetNetworksAsync(string agentUrl, CancellationToken ct)
    {
        var response = await _http.GetAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/networks", ct);
        if (!response.IsSuccessStatusCode) return new();
        return await response.Content.ReadFromJsonAsync<List<DockerNetworkDto>>(SnakeCase, ct) ?? new();
    }

    public async Task<DockerNetworkDto> CreateNetworkAsync(string agentUrl, string name, string driver, CancellationToken ct)
    {
        var response = await _http.PostAsJsonAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/networks",
            new { name, driver },
            ct);
        await EnsureSuccessAsync(response, ct);
        return await response.Content.ReadFromJsonAsync<DockerNetworkDto>(SnakeCase, ct) ?? new();
    }

    public async Task<string> DeleteNetworkAsync(string agentUrl, string id, CancellationToken ct)
    {
        var response = await _http.DeleteAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/networks/{Uri.EscapeDataString(id)}", ct);
        await EnsureSuccessAsync(response, ct);
        var result = await response.Content.ReadFromJsonAsync<MessageResult>(SnakeCase, ct);
        return result?.Message ?? string.Empty;
    }

    // ── IDockerComposeAgentClient ─────────────────────────────────────────────

    public async Task<List<string>> GetComposeServicesAsync(string agentUrl, string filePath, CancellationToken ct)
    {
        var response = await _http.GetAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/compose/services?file_path={Uri.EscapeDataString(filePath)}", ct);
        if (!response.IsSuccessStatusCode) return new();
        return await response.Content.ReadFromJsonAsync<List<string>>(SnakeCase, ct) ?? new();
    }

    public async Task<DockerComposeResultDto> RunComposeAsync(string agentUrl, string filePath, string? serviceName, CancellationToken ct)
    {
        var response = await _http.PostAsJsonAsync(
            $"{agentUrl.TrimEnd('/')}/api/internal/docker/compose/run",
            new { file_path = filePath, service_name = serviceName },
            ct);
        await EnsureSuccessAsync(response, ct);
        return await response.Content.ReadFromJsonAsync<DockerComposeResultDto>(SnakeCase, ct) ?? new();
    }

    // ─────────────────────────────────────────────────────────────────────────

    private sealed class MessageResult
    {
        public string Message { get; init; } = string.Empty;
    }

    private sealed class UploadResult
    {
        public string Message { get; init; } = string.Empty;
        public string Path    { get; init; } = string.Empty;
        public long   Size    { get; init; }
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
