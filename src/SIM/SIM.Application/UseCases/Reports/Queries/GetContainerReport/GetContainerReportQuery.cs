using MediatR;
using SIM.Application.UseCases.Reports.DTOs;

namespace SIM.Application.UseCases.Reports.Queries.GetContainerReport;

public class GetContainerReportQuery : IRequest<ContainerReportResponse>
{
    public Guid? ServerId { get; set; }
    public string Range { get; set; } = "24h";
    public string Sort { get; set; } = "cpu";
    public int Top { get; set; } = 20;
    public string? ContainerName { get; set; }
}
