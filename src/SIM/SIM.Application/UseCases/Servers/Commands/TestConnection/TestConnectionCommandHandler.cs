using Common.Application.Interfaces;
using MediatR;

namespace SIM.Application.UseCases.Servers.Commands.TestConnection;

public class TestConnectionCommandHandler : IRequestHandler<TestConnectionCommand, bool>
{
    private readonly IProcessAgentClient _agentClient; 

    public TestConnectionCommandHandler(IProcessAgentClient agentClient)
    {
        _agentClient = agentClient;
    }

    public async Task<bool> Handle(TestConnectionCommand request, CancellationToken ct)
    {
        var agentUrl = $"http://{request.InternalIp}:{request.AgentPort}";
        return await _agentClient.TestConnectionAsync(agentUrl, ct);
    }
}