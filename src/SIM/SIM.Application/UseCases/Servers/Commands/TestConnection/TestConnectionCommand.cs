using MediatR;

namespace SIM.Application.UseCases.Servers.Commands.TestConnection;

public class TestConnectionCommand : IRequest<bool>
{
    public string InternalIp { get; set; } = string.Empty;
    public int AgentPort { get; set; }
}