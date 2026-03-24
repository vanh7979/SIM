using MediatR;

namespace SIM.Application.UseCases.SystemServices.Commands.RestartSystemService;

public class RestartSystemServiceCommand : IRequest<bool>
{
    public Guid ServerId { get; set; }
    public string ServiceName { get; set; } = string.Empty;
}
