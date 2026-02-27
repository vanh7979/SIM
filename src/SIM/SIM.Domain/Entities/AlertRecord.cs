using SIM.Domain.Enums;

namespace SIM.Domain.Entities;

public class AlertRecord
{
    public Guid Id { get; set; }
    public Guid ServerId { get; set; }
    public AlertMetric Metric { get; set; }
    public AlertState CurrentState { get; set; }
    public string? MetricKey { get; set; }
    public bool HasEverBeenHealthy {get; set;}
    public DateTimeOffset LastStateChangedAt { get; set; }
    public DateTimeOffset? LastAlertSentAt { get; set; }
}