using MediatR;

namespace SIM.Application.UseCases.ManagementAgentClient.Queries.GetContainerLogs;

public record GetServerContainerLogsQuery(Guid ServerId, string ContainerId, int Tail = 100) : IRequest<string>;