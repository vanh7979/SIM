using MediatR;

namespace SIM.Application.UseCases.Containers.Queries.GetContainerLogs;

public class GetContainerLogsQuery : IRequest<string>
{
    public Guid ServerId { get; set; }
    public string ContainerId { get; set; } = string.Empty;
    public int Tail { get; set; } = 50;
}
