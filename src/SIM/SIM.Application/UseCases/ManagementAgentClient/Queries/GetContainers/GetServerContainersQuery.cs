using Common.Application.DTOs;
using MediatR;

namespace SIM.Application.UseCases.ManagementAgentClient.Queries.GetContainers;

public record GetServerContainersQuery(Guid ServerId) : IRequest<List<ContainerDto>>;