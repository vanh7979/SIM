using MediatR;
using SIM.Application.UseCases.Reports.DTOs;

namespace SIM.Application.UseCases.Reports.Queries.GetGpuAvailability;

public class GetGpuAvailabilityQuery : IRequest<GpuAvailabilityResponse>
{
    public Guid ServerId { get; set; }
}
