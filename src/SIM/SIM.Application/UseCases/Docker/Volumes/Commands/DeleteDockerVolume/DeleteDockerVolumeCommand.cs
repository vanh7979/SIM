using MediatR;

namespace SIM.Application.UseCases.Docker.Volumes.Commands.DeleteDockerVolume;

public class DeleteDockerVolumeCommand : IRequest<string>
{
    public Guid ServerId { get; set; }
    public string Name { get; set; } = string.Empty;
}
