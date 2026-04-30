using MediatR;
using SIM.Application.UseCases.Reports.DTOs;

namespace SIM.Application.UseCases.Reports.Queries.GetGpuRealtime;

public class GetGpuRealtimeQuery : IRequest<GpuRealtimeResponse>
{
    public Guid ServerId { get; set; }
}
