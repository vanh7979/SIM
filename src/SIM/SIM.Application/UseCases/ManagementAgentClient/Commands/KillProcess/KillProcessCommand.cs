using MediatR;

namespace SIM.Application.UseCases.ManagementAgentClient.Commands.KillProcess;

public class KillProcessCommand : IRequest
{
    public Guid ServerId { get; set; }
    public int  Pid      { get; set; }
}
