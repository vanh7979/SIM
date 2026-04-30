using System.Globalization;
using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.UseCases.Reports.DTOs;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.Reports.Queries.GetGpuRealtime;

public class GetGpuRealtimeQueryHandler
    : IRequestHandler<GetGpuRealtimeQuery, GpuRealtimeResponse>
{
    private readonly IContainerAgentClient _agentClient;
    private readonly IReadRepository<Server> _serverRepo;

    public GetGpuRealtimeQueryHandler(
        IContainerAgentClient agentClient,
        IReadRepository<Server> serverRepo)
    {
        _agentClient = agentClient;
        _serverRepo = serverRepo;
    }

    public async Task<GpuRealtimeResponse> Handle(
        GetGpuRealtimeQuery request, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct);

        if (string.IsNullOrEmpty(agentUrl))
            return new GpuRealtimeResponse();

        try
        {
            var metricsText = await _agentClient.GetMetricsTextAsync(agentUrl, ct);
            var cards = ParseGpuCards(metricsText);
            return new GpuRealtimeResponse { GpuCards = cards, HasGpu = cards.Count > 0 };
        }
        catch
        {
            return new GpuRealtimeResponse();
        }
    }

    internal static List<GpuCardDto> ParseGpuCards(string metricsText)
    {
        var gpus = new Dictionary<int, GpuCardDto>();

        foreach (var line in metricsText.Split('\n'))
        {
            if (line.StartsWith('#') || !line.StartsWith("agent_gpu_"))
                continue;
            if (line.StartsWith("agent_gpu_container_") || line.StartsWith("agent_gpu_count"))
                continue;

            var braceStart = line.IndexOf('{');
            var braceEnd = line.IndexOf('}');
            if (braceStart < 0 || braceEnd < 0) continue;

            var metricName = line[..braceStart];
            var labelStr = line[(braceStart + 1)..braceEnd];
            var valueStr = line[(braceEnd + 1)..].Trim();

            if (!double.TryParse(valueStr, NumberStyles.Float,
                    CultureInfo.InvariantCulture, out var value))
                continue;

            int gpuIndex = 0;
            string gpuName = "";
            foreach (var pair in labelStr.Split(','))
            {
                var eq = pair.IndexOf('=');
                if (eq <= 0) continue;
                var k = pair[..eq];
                var v = pair[(eq + 1)..].Trim('"');
                if (k == "gpu") int.TryParse(v, out gpuIndex);
                else if (k == "gpu_name") gpuName = v;
            }

            if (!gpus.TryGetValue(gpuIndex, out var card))
            {
                card = new GpuCardDto { GpuIndex = gpuIndex, GpuName = gpuName };
                gpus[gpuIndex] = card;
            }

            switch (metricName)
            {
                case "agent_gpu_utilization_percent": card.UtilizationPercent = value; break;
                case "agent_gpu_memory_total_mb":     card.MemoryTotalMb = value; break;
                case "agent_gpu_memory_used_mb":      card.MemoryUsedMb = value; break;
                case "agent_gpu_temperature_celsius":  card.TemperatureCelsius = value; break;
                case "agent_gpu_power_draw_watts":     card.PowerDrawWatts = value; break;
                case "agent_gpu_power_limit_watts":    card.PowerLimitWatts = value; break;
                case "agent_gpu_fan_speed_percent":    card.FanSpeedPercent = value; break;
            }
        }

        return gpus.Values.OrderBy(g => g.GpuIndex).ToList();
    }
}
