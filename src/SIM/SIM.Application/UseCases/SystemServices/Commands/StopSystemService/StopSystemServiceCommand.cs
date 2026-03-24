using MediatR;

namespace SIM.Application.UseCases.SystemServices.Commands.StopSystemService;

public class StopSystemServiceCommand : IRequest<bool>
{
    public Guid ServerId { get; set; }
    public string ServiceName { get; set; } = string.Empty;
}
