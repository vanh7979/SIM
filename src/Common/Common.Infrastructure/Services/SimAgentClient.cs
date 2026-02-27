using System.Net.Http.Json;

namespace Common.Infrastructure.Services;

public class SimAgentClient
{
    private readonly HttpClient _http;

    public SimAgentClient(HttpClient http)
    {
        _http = http;
    }

    public async Task<double> GetCpuUsageAsync(CancellationToken ct)
    {
        var resp = await _http.GetFromJsonAsync<AgentHealthDto>("/health", ct);

        return resp!.CpuUsage;
    }

    public async Task<double> GetMaxCpuAsync(string agentUrl, CancellationToken ct)
    {
        using var client = new HttpClient
        {
            BaseAddress = new Uri(agentUrl),
            Timeout = TimeSpan.FromSeconds(5)
        };

        var processes = await client
            .GetFromJsonAsync<List<AgentProcessDto>>("/api/internal/processes", ct);

        return processes?.Max(p => p.Cpu) ?? 0;
    }

    public async Task<List<ServiceStatusDto>> GetServiceStatusesAsync(
        string agentUrl,
        CancellationToken ct)
    {
        using var client = new HttpClient
        {
            BaseAddress = new Uri(agentUrl),
            Timeout = TimeSpan.FromSeconds(5)
        };

        var metrics = await client.GetStringAsync("/metrics", ct);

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
}

public class AgentHealthDto
{
    public double CpuUsage { get; set; }
}

public class AgentProcessDto
{
    public int Pid { get; set; }
    public string Command { get; set; } = "";
    public double Cpu { get; set; }
}

public class ServiceStatusDto
{
    public string Name { get; set; } = "";
    public bool IsUp { get; set; }
}