using Common.Application.DTOs.Docker;
using MediatR;

namespace SIM.Application.UseCases.Docker.Images.Queries.GetDockerImages;

public class GetDockerImagesQuery : IRequest<List<DockerImageDto>>
{
    public Guid ServerId { get; set; }
}
