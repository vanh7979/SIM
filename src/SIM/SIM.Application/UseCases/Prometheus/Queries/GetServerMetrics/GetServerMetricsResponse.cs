using Common.Application.DTOs;
using SIM.Application.UseCases.Prometheus.Queries.GetServerStatus;

namespace SIM.Application.UseCases.Prometheus.Queries.GetServerMetrics;

public class GetServerMetricsResponse
{
    public required Guid Id { get; init; }
    public string Name { get; init; } = null!;
    public string IpAddress { get; init; } = null!;
    public string Role { get; init; } = null!;
    public string Status { get; set; } = "UNKNOWN";
    public ServerMetrics? Metrics { get; set; }
    public List<ServerAssignmentDto> Assignments { get; init; } = [];

    internal string JobName { get; init; } = null!;
}