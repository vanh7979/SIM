using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.UseCases.Reports.DTOs;
using SIM.Infrastructure.Persistence.DbContext;

namespace SIM.Application.UseCases.Reports.Queries.GetContainerReport;

public class GetContainerReportQueryHandler
    : IRequestHandler<GetContainerReportQuery, ContainerReportResponse>
{
    private readonly SimDbContext _db;

    public GetContainerReportQueryHandler(SimDbContext db) => _db = db;

    public async Task<ContainerReportResponse> Handle(
        GetContainerReportQuery request, CancellationToken ct)
    {
        var since = DateTimeOffset.UtcNow - ParseRange(request.Range);

        var query = _db.ContainerMetrics
            .AsNoTracking()
            .Where(m => m.Timestamp >= since);

        if (request.ServerId.HasValue)
            query = query.Where(m => m.ServerId == request.ServerId.Value);

        // Summary: aggregate per container — Math.Round not translatable to SQL, do rounding client-side
        var rawSummary = await query
            .GroupBy(m => new { m.ContainerName, m.ServerId, ServerName = m.Server.Name })
            .Select(g => new
            {
                g.Key.ContainerName,
                g.Key.ServerId,
                g.Key.ServerName,
                AvgCpu = g.Average(m => m.CpuPercent),
                MaxCpu = g.Max(m => m.CpuPercent),
                AvgMemory = g.Average(m => m.MemoryPercent),
                MaxMemory = g.Max(m => m.MemoryPercent),
                AvgMemoryMb = g.Average(m => m.MemoryUsedMb),
                MaxMemoryMb = g.Max(m => m.MemoryUsedMb),
                DataPoints = g.Count(),
            })
            .ToListAsync(ct);

        var sorted = request.Sort.ToLowerInvariant() switch
        {
            "memory" or "mem" => rawSummary.OrderByDescending(s => s.AvgMemory),
            _ => rawSummary.OrderByDescending(s => s.AvgCpu),
        };

        var summary = sorted
            .Take(request.Top)
            .Select(s => new ContainerReportDto
            {
                ContainerName = s.ContainerName,
                ServerId = s.ServerId,
                ServerName = s.ServerName,
                AvgCpu = Math.Round(s.AvgCpu, 2),
                MaxCpu = Math.Round(s.MaxCpu, 2),
                AvgMemory = Math.Round(s.AvgMemory, 2),
                MaxMemory = Math.Round(s.MaxMemory, 2),
                AvgMemoryMb = Math.Round(s.AvgMemoryMb, 1),
                MaxMemoryMb = Math.Round(s.MaxMemoryMb, 1),
                DataPoints = s.DataPoints,
            })
            .ToList();

        // Time series: if a specific container is requested
        var timeSeries = new List<ContainerTimeSeriesDto>();
        if (!string.IsNullOrEmpty(request.ContainerName))
        {
            timeSeries = await query
                .Where(m => m.ContainerName == request.ContainerName)
                .OrderBy(m => m.Timestamp)
                .Select(m => new ContainerTimeSeriesDto
                {
                    Timestamp = m.Timestamp,
                    CpuPercent = m.CpuPercent,
                    MemoryPercent = m.MemoryPercent,
                    MemoryUsedMb = m.MemoryUsedMb,
                })
                .ToListAsync(ct);

            timeSeries = timeSeries
                .Select(m => new ContainerTimeSeriesDto
                {
                    Timestamp = m.Timestamp,
                    CpuPercent = Math.Round(m.CpuPercent, 2),
                    MemoryPercent = Math.Round(m.MemoryPercent, 2),
                    MemoryUsedMb = Math.Round(m.MemoryUsedMb, 1),
                })
                .ToList();
        }

        return new ContainerReportResponse
        {
            Summary = summary,
            TimeSeries = timeSeries,
        };
    }

    private static TimeSpan ParseRange(string range) => range.ToLowerInvariant() switch
    {
        "5m"  => TimeSpan.FromMinutes(5),
        "15m" => TimeSpan.FromMinutes(15),
        "30m" => TimeSpan.FromMinutes(30),
        "1h"  => TimeSpan.FromHours(1),
        "6h"  => TimeSpan.FromHours(6),
        "24h" => TimeSpan.FromHours(24),
        "7d"  => TimeSpan.FromDays(7),
        "14d" => TimeSpan.FromDays(14),
        _     => TimeSpan.FromHours(24),
    };
}
