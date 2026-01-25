using System.Net.Http.Json;
using System.Text.Json;

namespace Common.Infrastructure.Services;

public class PrometheusService
{
    private readonly HttpClient _http;

    public PrometheusService(HttpClient http) => _http = http;

    public async Task<double?> GetCpuUsageAsync(string jobName)
    {
        var query = $"100 - (avg by (job) (irate(node_cpu_seconds_total{{mode='idle',job='{jobName}'}}[1m])) * 100)";
        return await QueryMetricAsync(query);
    }

    public async Task<bool> IsServerUpAsync(string jobName)
    {
        var query = $"up{{job='{jobName}'}}";
        var result = await QueryMetricAsync(query);
        return result == 1;
    }

    private async Task<double?> QueryMetricAsync(string query)
    {
        try
        {
            var response = await _http.GetFromJsonAsync<JsonElement>($"/api/v1/query?query={Uri.EscapeDataString(query)}");
            var result = response.GetProperty("data").GetProperty("result");

            if (result.GetArrayLength() > 0)
            {
                var valueArray = result[0].GetProperty("value");
                return double.Parse(valueArray[1].GetString()!);
            }
        }
        catch {  }
        return null;
    }
    
    public async Task<double?> GetMemoryUsageAsync(string jobName)
    {
        var query = """
                    100 * (1 - 
                    (node_memory_MemAvailable_bytes{job='%JOB%'} 
                    / node_memory_MemTotal_bytes{job='%JOB%'}))
                    """.Replace("%JOB%", jobName);

        return await QueryMetricAsync(query);
    }

    public async Task<double?> GetDiskUsageAsync(string jobName)
    {
        var query = """
                    100 * (1 - 
                    (node_filesystem_free_bytes{job='%JOB%',mountpoint='/'} 
                    / node_filesystem_size_bytes{job='%JOB%',mountpoint='/'}))
                    """.Replace("%JOB%", jobName);

        return await QueryMetricAsync(query);
    }

    public async Task<double?> GetLoadAvg1mAsync(string jobName)
    {
        var query = $"node_load1{{job='{jobName}'}}";
        return await QueryMetricAsync(query);
    }

    public async Task<double?> GetUptimeSecondsAsync(string jobName)
    {
        var query = $"time() - node_boot_time_seconds{{job='{jobName}'}}";
        return await QueryMetricAsync(query);
    }
}