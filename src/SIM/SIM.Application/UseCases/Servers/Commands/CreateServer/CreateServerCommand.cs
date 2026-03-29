using MediatR;

namespace SIM.Application.UseCases.Servers.Commands.CreateServer;

public class CreateServerCommand : IRequest<Guid>
{
    public string Name { get; set; } = string.Empty;
    public string IpAddress { get; set; } = string.Empty;
    public string InternalIp { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public string JobName { get; set; } = string.Empty;
    public int AgentPort { get; set; } = 9200; 
}