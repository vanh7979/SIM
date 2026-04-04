using Common.Application.DTOs.Docker;
using MediatR;

namespace SIM.Application.UseCases.Docker.Containers.Queries.InspectContainer;

public class InspectContainerQuery : IRequest<DockerContainerInspectDto>
{
    public Guid ServerId { get; set; }
    public string ContainerId { get; set; } = string.Empty;
}
