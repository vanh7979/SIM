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

    public async Task<List<GpuMetricResult>> GetGpuMetricsAsync(string agentInstance)
    {
        var results = new List<GpuMetricResult>();
        var metrics = new (string MetricName, string FieldName)[] {
            ("agent_gpu_utilization_percent", "UtilizationPercent"),
            ("agent_gpu_memory_total_mb", "MemoryTotalMb"),
            ("agent_gpu_memory_used_mb", "MemoryUsedMb"),
            ("agent_gpu_temperature_celsius", "TemperatureCelsius"),
            ("agent_gpu_power_draw_watts", "PowerDrawWatts"),
            ("agent_gpu_power_limit_watts", "PowerLimitWatts"),
            ("agent_gpu_fan_speed_percent", "FanSpeedPercent"),
        };

        foreach (var (metricName, fieldName) in metrics)
        {
            try
            {
                var query = $"{metricName}{{instance='{agentInstance}'}}";
                var response = await _http.GetFromJsonAsync<JsonElement>($"/api/v1/query?query={Uri.EscapeDataString(query)}");
                var result = response.GetProperty("data").GetProperty("result");

                foreach (var item in result.EnumerateArray())
                {
                    var labels = item.GetProperty("metric");
                    var valueEl = item.GetProperty("value")[1];
                    var value = valueEl.ValueKind == JsonValueKind.String
                        ? valueEl.GetString() ?? "0"
                        : valueEl.GetRawText();

                    var gpuIndex = labels.TryGetProperty("gpu", out var g) && int.TryParse(g.GetString(), out var gi) ? gi : 0;
                    var gpuName = labels.TryGetProperty("gpu_name", out var n) ? n.GetString() ?? "" : "";

                    var existing = results.FirstOrDefault(r => r.GpuIndex == gpuIndex);
                    if (existing == null)
                    {
                        existing = new GpuMetricResult { GpuIndex = gpuIndex, GpuName = gpuName };
                        results.Add(existing);
                    }

                    var prop = typeof(GpuMetricResult).GetProperty(fieldName);
                    if (prop != null && double.TryParse(value, out var numValue))
                    {
                        prop.SetValue(existing, numValue);
                    }
                }
            }
            catch {  }
        }

        return results.OrderBy(r => r.GpuIndex).ToList();
    }

    public async Task<List<GpuMetricRangeResult>> GetGpuMetricsRangeAsync(string agentInstance, DateTimeOffset start, DateTimeOffset end, string step)
    {
        var metrics = new (string MetricName, string Field)[]
        {
            ("agent_gpu_utilization_percent",  "Utilization"),
            ("agent_gpu_memory_used_mb",        "MemoryUsedMb"),
            ("agent_gpu_temperature_celsius",   "TemperatureCelsius"),
            ("agent_gpu_power_draw_watts",      "PowerDrawWatts"),
        };

        var results = new List<GpuMetricRangeResult>();

        foreach (var (metricName, field) in metrics)
        {
            try
            {
                var query = $"{metricName}{{instance='{agentInstance}'}}";
                var url = $"/api/v1/query_range" +
                          $"?query={Uri.EscapeDataString(query)}" +
                          $"&start={start.ToUnixTimeSeconds()}" +
                          $"&end={end.ToUnixTimeSeconds()}" +
                          $"&step={Uri.EscapeDataString(step)}";

                var response = await _http.GetFromJsonAsync<JsonElement>(url);
                var result = response.GetProperty("data").GetProperty("result");

                foreach (var item in result.EnumerateArray())
                {
                    var labels    = item.GetProperty("metric");
                    var gpuIndex  = labels.TryGetProperty("gpu",      out var g) && int.TryParse(g.GetString(), out var gi) ? gi : 0;
                    var gpuName   = labels.TryGetProperty("gpu_name", out var n) ? n.GetString()!  : "";

                    var existing = results.FirstOrDefault(r => r.GpuIndex == gpuIndex);
                    if (existing == null)
                    {
                        existing = new GpuMetricRangeResult { GpuIndex = gpuIndex, GpuName = gpuName };
                        results.Add(existing);
                    }

                    var points = item.GetProperty("values").EnumerateArray()
                        .Select(v => new GpuTimeSeriesPoint
                        {
                            Timestamp = v[0].GetInt64(),
                            Value     = double.TryParse(v[1].GetString(), out var d) ? d : 0,
                        })
                        .ToList();

                    switch (field)
                    {
                        case "Utilization":        existing.Utilization        = points; break;
                        case "MemoryUsedMb":       existing.MemoryUsedMb       = points; break;
                        case "TemperatureCelsius": existing.TemperatureCelsius = points; break;
                        case "PowerDrawWatts":     existing.PowerDrawWatts     = points; break;
                    }
                }
            }
            catch {  }
        }

        return results.OrderBy(r => r.GpuIndex).ToList();
    }

    public async Task<List<GpuContainerMetricRangeResult>> GetGpuContainerMetricsRangeAsync(string agentInstance, DateTimeOffset start, DateTimeOffset end, string step)
    {
        var merged = new Dictionary<string, GpuContainerMetricRangeResult>(StringComparer.OrdinalIgnoreCase);
        try
        {
            var query = $"agent_gpu_container_memory_used_mb{{instance='{agentInstance}'}}";
            var url = $"/api/v1/query_range" +
                      $"?query={Uri.EscapeDataString(query)}" +
                      $"&start={start.ToUnixTimeSeconds()}" +
                      $"&end={end.ToUnixTimeSeconds()}" +
                      $"&step={Uri.EscapeDataString(step)}";

            var response = await _http.GetFromJsonAsync<JsonElement>(url);
            var result = response.GetProperty("data").GetProperty("result");

            foreach (var item in result.EnumerateArray())
            {
                var labels = item.GetProperty("metric");
                var containerId = labels.TryGetProperty("container_id", out var c) ? c.GetString() ?? "" : "";
                var containerName = labels.TryGetProperty("container_name", out var n) ? n.GetString() ?? "" : "";

                var points = item.GetProperty("values").EnumerateArray()
                    .Select(v => new GpuTimeSeriesPoint
                    {
                        Timestamp = v[0].GetInt64(),
                        Value = double.TryParse(v[1].GetString(), out var d) ? d : 0,
                    })
                    .ToList();

                var key = containerId == "host" ? $"host:{containerName}" : containerId;

                if (merged.TryGetValue(key, out var existing))
                {
                    existing.MemoryUsedMb.AddRange(points);
                    if (!IsHash(containerName) && IsHash(existing.ContainerName))
                        existing.ContainerName = containerName;
                }
                else
                {
                    merged[key] = new GpuContainerMetricRangeResult
                    {
                        ContainerId = containerId,
                        ContainerName = containerId == "host" ? $"host: {containerName}" : containerName,
                        MemoryUsedMb = points,
                    };
                }
            }
        }
        catch { }

        foreach (var r in merged.Values)
        {
            r.MemoryUsedMb = r.MemoryUsedMb.OrderBy(p => p.Timestamp).ToList();
            if (IsHash(r.ContainerName))
            {
                var dashIdx = r.ContainerName.IndexOf('-');
                r.ContainerName = dashIdx > 0
                    ? r.ContainerName[(dashIdx + 1)..]
                    : r.ContainerId;
            }
        }

        return merged.Values
            .Where(r => !IsHash(r.ContainerName))
            .ToList();
    }

    public async Task<ContainerMetricRangeResult> GetContainerMetricsRangeAsync(
        string agentInstance, string containerName,
        DateTimeOffset start, DateTimeOffset end, string step)
    {
        var result = new ContainerMetricRangeResult();
        var metrics = new (string MetricName, string Field)[]
        {
            ("agent_container_cpu_percent",    "CpuPercent"),
            ("agent_container_memory_percent", "MemoryPercent"),
            ("agent_container_memory_used_mb", "MemoryUsedMb"),
        };

        var tasks = metrics.Select(async m =>
        {
            try
            {
                var query = $"{m.MetricName}{{instance='{agentInstance}',container_name='{containerName}'}}";
                var url = $"/api/v1/query_range" +
                          $"?query={Uri.EscapeDataString(query)}" +
                          $"&start={start.ToUnixTimeSeconds()}" +
                          $"&end={end.ToUnixTimeSeconds()}" +
                          $"&step={Uri.EscapeDataString(step)}";

                var response = await _http.GetFromJsonAsync<JsonElement>(url);
                var series   = response.GetProperty("data").GetProperty("result");
                if (series.GetArrayLength() == 0) return;

                var points = series[0].GetProperty("values").EnumerateArray()
                    .Select(v => new GpuTimeSeriesPoint
                    {
                        Timestamp = v[0].GetInt64(),
                        Value     = double.TryParse(v[1].GetString(), out var d) ? Math.Round(d, 2) : 0,
                    })
                    .ToList();

                switch (m.Field)
                {
                    case "CpuPercent":    result.CpuPercent    = points; break;
                    case "MemoryPercent": result.MemoryPercent = points; break;
                    case "MemoryUsedMb":  result.MemoryUsedMb  = points; break;
                }
            }
            catch { }
        });

        await Task.WhenAll(tasks);
        return result;
    }

    private static bool IsHash(string name)
    {
        if (name.Length < 12) return false;
        int hexLen = 0;
        foreach (var c in name)
        {
            if (c is >= '0' and <= '9' or >= 'a' and <= 'f') hexLen++;
            else break;
        }
        return hexLen >= 12;
    }

    public async Task<List<GpuContainerMetricResult>> GetGpuContainerMetricsAsync(string agentInstance)
    {
        var results = new List<GpuContainerMetricResult>();
        try
        {
            var query = $"agent_gpu_container_memory_used_mb{{instance='{agentInstance}'}}";
            var response = await _http.GetFromJsonAsync<JsonElement>($"/api/v1/query?query={Uri.EscapeDataString(query)}");
            var result = response.GetProperty("data").GetProperty("result");

            foreach (var item in result.EnumerateArray())
            {
                var labels = item.GetProperty("metric");
                var valueEl = item.GetProperty("value")[1];
                var value = valueEl.ValueKind == JsonValueKind.String
                    ? valueEl.GetString() ?? "0"
                    : valueEl.GetRawText();

                var containerId = labels.TryGetProperty("container_id", out var c) ? c.GetString() ?? "" : "";
                var containerName = labels.TryGetProperty("container_name", out var n) ? n.GetString() ?? "" : "";

                if (double.TryParse(value, out var mb))
                {
                    results.Add(new GpuContainerMetricResult
                    {
                        ContainerId = containerId,
                        ContainerName = containerId == "host" ? $"host: {containerName}" : containerName,
                        GpuMemoryUsedMb = mb
                    });
                }
            }
        }
        catch {  }

        return results.OrderByDescending(r => r.GpuMemoryUsedMb).ToList();
    }
}

public class GpuMetricResult
{
    public int GpuIndex { get; set; }
    public string GpuName { get; set; } = "";
    public double UtilizationPercent { get; set; }
    public double MemoryTotalMb { get; set; }
    public double MemoryUsedMb { get; set; }
    public double TemperatureCelsius { get; set; }
    public double PowerDrawWatts { get; set; }
    public double PowerLimitWatts { get; set; }
    public double FanSpeedPercent { get; set; }
}

public class GpuTimeSeriesPoint
{
    public long Timestamp { get; set; }
    public double Value { get; set; }
}

public class GpuMetricRangeResult
{
    public int GpuIndex { get; set; }
    public string GpuName { get; set; } = "";
    public List<GpuTimeSeriesPoint> Utilization { get; set; } = new();
    public List<GpuTimeSeriesPoint> MemoryUsedMb { get; set; } = new();
    public List<GpuTimeSeriesPoint> TemperatureCelsius { get; set; } = new();
    public List<GpuTimeSeriesPoint> PowerDrawWatts { get; set; } = new();
}

public class GpuContainerMetricResult
{
    public string ContainerId { get; set; } = "";
    public string ContainerName { get; set; } = "";
    public double GpuMemoryUsedMb { get; set; }
}

public class GpuContainerMetricRangeResult
{
    public string ContainerId { get; set; } = "";
    public string ContainerName { get; set; } = "";
    public List<GpuTimeSeriesPoint> MemoryUsedMb { get; set; } = new();
}

public class ContainerMetricRangeResult
{
    public List<GpuTimeSeriesPoint> CpuPercent    { get; set; } = new();
    public List<GpuTimeSeriesPoint> MemoryPercent { get; set; } = new();
    public List<GpuTimeSeriesPoint> MemoryUsedMb  { get; set; } = new();
}