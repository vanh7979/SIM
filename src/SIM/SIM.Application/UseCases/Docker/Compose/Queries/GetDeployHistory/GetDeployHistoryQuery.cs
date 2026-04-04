using Common.Application.DTOs.Docker;
using MediatR;

namespace SIM.Application.UseCases.Docker.Compose.Queries.GetDeployHistory;

public class GetDeployHistoryQuery : IRequest<List<DeployHistoryDto>>
{
    public Guid ServerId { get; set; }
}
