using MediatR;

namespace SIM.Application.UseCases.Docker.Images.Commands.DeleteDockerImage;

public class DeleteDockerImageCommand : IRequest<string>
{
    public Guid ServerId { get; set; }
    public string ImageId { get; set; } = string.Empty;
    public bool Force { get; set; }
}
