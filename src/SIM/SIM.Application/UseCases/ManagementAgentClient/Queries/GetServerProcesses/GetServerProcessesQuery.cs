using Common.Application.DTOs;
using MediatR;

namespace SIM.Application.UseCases.ManagementAgentClient.Queries.GetServerProcesses;

public record GetServerProcessesQuery(Guid ServerId) : IRequest<List<ProcessDto>>;