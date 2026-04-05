using MediatR;

namespace SIM.Application.UseCases.Servers.Commands.UpdateServer;

public class UpdateServerCommand : IRequest<bool>
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string IpAddress { get; set; } = string.Empty;
    public string InternalIp { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public string JobName { get; set; } = string.Empty;
    public int AgentPort { get; set; }
    public bool IsActive { get; set; }
    public List<Guid> AssignedUserIds { get; set; } = [];
}