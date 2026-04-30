using MediatR;
using SIM.Application.UseCases.Reports.DTOs;

namespace SIM.Application.UseCases.Reports.Queries.GetGpuDailyReport;

public class GetGpuDailyReportQuery : IRequest<GpuDailyReportResponse>
{
    public Guid ServerId { get; set; }
    public string Range { get; set; } = "24h";
}
