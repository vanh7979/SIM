using Common.Application.DTOs;
using MediatR;

namespace SIM.Application.UseCases.Containers.Queries.GetContainers;

public class GetContainersQuery : IRequest<List<ContainerDto>>
{
    public Guid ServerId { get; set; }
}
