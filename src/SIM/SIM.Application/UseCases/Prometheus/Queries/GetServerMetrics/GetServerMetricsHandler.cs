using Common.Application.DTOs;
using Common.Application.Interfaces;
using Common.Infrastructure.Services;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.UseCases.Prometheus.Queries.GetServerStatus;
using SIM.Domain.Entities;
using SIM.Domain.Exceptions;

namespace SIM.Application.UseCases.Prometheus.Queries.GetServerMetrics;

public class GetServerMetricsHandler : IRequestHandler<GetServerMetricsQuery, GetServerMetricsResponse>
{
    private readonly IReadRepository<Server> _serverRepo;
    private readonly PrometheusService       _prometheus;

    public GetServerMetricsHandler(IReadRepository<Server> serverRepo, PrometheusService prometheus)
    {
        _serverRepo = serverRepo;
        _prometheus = prometheus;
    }

    public async Task<GetServerMetricsResponse> Handle(GetServerMetricsQuery request, CancellationToken ct)
    {
        var server = await _serverRepo.Query()
            .Include(s => s.Assignments).ThenInclude(a => a.User)
            .Where(s => s.Id == request.ServerId && s.IsActive)
            .Select((Server s) => new GetServerMetricsResponse
            {
                Id          = s.Id,
                Name        = s.Name,
                IpAddress   = s.IpAddress,
                Role        = s.Role,
                JobName     = s.JobName,
                Assignments = s.Assignments.Select((ServerAssignment a) => new ServerAssignmentDto
                {
                    UserId   = a.UserId,
                    FullName = a.User.FullName,
                }).ToList(),
            })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException(nameof(Server), request.ServerId);

        if (string.IsNullOrWhiteSpace(server.JobName))
        {
            server.Status = "UNKNOWN";
            return server;
        }

        var isUp = await _prometheus.IsServerUpAsync(server.JobName);
        server.Status = isUp ? "UP" : "DOWN";

        if (isUp)
        {
            var cpuTask    = _prometheus.GetCpuUsageAsync(server.JobName);
            var memTask    = _prometheus.GetMemoryUsageAsync(server.JobName);
            var diskTask   = _prometheus.GetDiskUsageAsync(server.JobName);
            var loadTask   = _prometheus.GetLoadAvg1mAsync(server.JobName);
            var uptimeTask = _prometheus.GetUptimeSecondsAsync(server.JobName);

            await Task.WhenAll(cpuTask, memTask, diskTask, loadTask, uptimeTask);

            server.Metrics = new ServerMetrics
            {
                Cpu           = cpuTask.Result,
                Memory        = memTask.Result,
                Disk          = diskTask.Result,
                LoadAvg1m     = loadTask.Result,
                UptimeSeconds = uptimeTask.Result,
            };
        }

        return server;
    }
}
