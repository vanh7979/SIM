using MediatR;
using SIM.Application.UseCases.Reports.DTOs;

namespace SIM.Application.UseCases.Reports.Queries.GetGpuReport;

public class GetGpuReportQuery : IRequest<GpuReportResponse>
{
    public Guid ServerId { get; set; }
    public string Range { get; set; } = "24h";
}
