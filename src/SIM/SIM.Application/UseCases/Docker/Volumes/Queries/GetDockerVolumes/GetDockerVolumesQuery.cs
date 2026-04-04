using Common.Application.DTOs.Docker;
using MediatR;

namespace SIM.Application.UseCases.Docker.Volumes.Queries.GetDockerVolumes;

public class GetDockerVolumesQuery : IRequest<List<DockerVolumeDto>>
{
    public Guid ServerId { get; set; }
}
