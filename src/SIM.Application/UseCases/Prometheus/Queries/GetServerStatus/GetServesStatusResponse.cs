namespace SIM.Application.UseCases.Prometheus.Queries.GetServerStatus;

public class GetServersStatusResponse
{
    public required Guid Id { get; init; }
    public string Name { get; init; } = null!;
    public string IpAddress { get; init; } = null!;
    public string Role { get; init; } = null!;
    public string Status { get; set; } = "UNKNOWN";
    public double? CpuUsage { get; set; }

    internal string JobName { get; init; } = null!;
}