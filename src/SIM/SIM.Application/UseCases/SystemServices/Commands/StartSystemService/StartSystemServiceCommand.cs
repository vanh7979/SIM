using MediatR;

namespace SIM.Application.UseCases.SystemServices.Commands.StartSystemServices;

public class StartSystemServiceCommand : IRequest<bool>
{
    public Guid ServerId { get; set; }
    public string ServiceName { get; set; } = string.Empty;
}
