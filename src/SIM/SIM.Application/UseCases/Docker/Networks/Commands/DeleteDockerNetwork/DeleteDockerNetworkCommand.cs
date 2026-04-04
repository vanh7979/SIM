using MediatR;

namespace SIM.Application.UseCases.Docker.Networks.Commands.DeleteDockerNetwork;

public class DeleteDockerNetworkCommand : IRequest<string>
{
    public Guid ServerId { get; set; }
    public string NetworkId { get; set; } = string.Empty;
}
