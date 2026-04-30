using Common.Application.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.UseCases.Reports.DTOs;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.Reports.Queries.GetGpuAvailability;

public class GetGpuAvailabilityQueryHandler
    : IRequestHandler<GetGpuAvailabilityQuery, GpuAvailabilityResponse>
{
    private readonly IContainerAgentClient _agentClient;
    private readonly IReadRepository<Server> _serverRepo;

    public GetGpuAvailabilityQueryHandler(
        IContainerAgentClient agentClient,
        IReadRepository<Server> serverRepo)
    {
        _agentClient = agentClient;
        _serverRepo = serverRepo;
    }

    public async Task<GpuAvailabilityResponse> Handle(
        GetGpuAvailabilityQuery request, CancellationToken ct)
    {
        var agentUrl = await _serverRepo.Query()
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select(s => s.AgentUrl)
            .FirstOrDefaultAsync(ct);

        if (string.IsNullOrEmpty(agentUrl))
            return new GpuAvailabilityResponse();

        try
        {
            var metricsText = await _agentClient.GetMetricsTextAsync(agentUrl, ct);
            return new GpuAvailabilityResponse
            {
                HasGpu = metricsText.Contains("agent_gpu_count "),
            };
        }
        catch
        {
            return new GpuAvailabilityResponse();
        }
    }
}
