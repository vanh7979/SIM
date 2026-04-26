using Common.Application.DTOs;

namespace SIM.Application.UseCases.Prometheus.Queries.GetServerStatus;

public class GetServersStatusResponse
{
    public required Guid Id { get; init; }
    public string Name { get; init; } = null!;
    public string IpAddress { get; init; } = null!;
    public string Role { get; init; } = null!;
    public string Status { get; set; } = "UNKNOWN";
    public ServerMetrics Metrics { get; set; } = new();
    public List<ServerAssignmentDto> Assignments { get; init; } = [];
    internal string JobName { get; init; } = null!;
    internal string AgentUrl { get; init; } = null!;
}

public class ServerMetrics
{
    public double? Cpu { get; set; }
    public double? Memory { get; set; }
    public double? Disk { get; set; }
    public double? LoadAvg1m { get; set; }
    public double? UptimeSeconds { get; set; }
}