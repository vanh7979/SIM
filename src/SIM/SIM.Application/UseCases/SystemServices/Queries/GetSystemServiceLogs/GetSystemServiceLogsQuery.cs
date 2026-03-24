using MediatR;

namespace SIM.Application.UseCases.SystemServices.Queries.GetSystemServiceLogs;

public class GetSystemServiceLogsQuery : IRequest<string>
{
    public Guid ServerId { get; set; }
    public string ServiceName { get; set; } = string.Empty;
    public int Tail { get; set; } = 50;
}
