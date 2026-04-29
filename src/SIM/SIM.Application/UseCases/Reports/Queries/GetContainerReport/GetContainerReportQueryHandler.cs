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

        // Summary: aggregate per container
        var summaryQuery = query
            .GroupBy(m => new { m.ContainerName, m.ServerId, ServerName = m.Server.Name })
            .Select(g => new ContainerReportDto
            {
                ContainerName = g.Key.ContainerName,
                ServerId = g.Key.ServerId,
                ServerName = g.Key.ServerName,
                AvgCpu = Math.Round(g.Average(m => m.CpuPercent), 2),
                MaxCpu = Math.Round(g.Max(m => m.CpuPercent), 2),
                AvgMemory = Math.Round(g.Average(m => m.MemoryPercent), 2),
                MaxMemory = Math.Round(g.Max(m => m.MemoryPercent), 2),
                AvgMemoryMb = Math.Round(g.Average(m => m.MemoryUsedMb), 1),
                MaxMemoryMb = Math.Round(g.Max(m => m.MemoryUsedMb), 1),
                DataPoints = g.Count(),
            });

        summaryQuery = request.Sort.ToLowerInvariant() switch
        {
            "memory" or "mem" => summaryQuery.OrderByDescending(s => s.AvgMemory),
            _ => summaryQuery.OrderByDescending(s => s.AvgCpu),
        };

        var summary = await summaryQuery
            .Take(request.Top)
            .ToListAsync(ct);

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
                    CpuPercent = Math.Round(m.CpuPercent, 2),
                    MemoryPercent = Math.Round(m.MemoryPercent, 2),
                    MemoryUsedMb = Math.Round(m.MemoryUsedMb, 1),
                })
                .ToListAsync(ct);
        }

        return new ContainerReportResponse
        {
            Summary = summary,
            TimeSeries = timeSeries,
        };
    }

    private static TimeSpan ParseRange(string range) => range.ToLowerInvariant() switch
    {
        "1h" => TimeSpan.FromHours(1),
        "6h" => TimeSpan.FromHours(6),
        "24h" => TimeSpan.FromHours(24),
        "7d" => TimeSpan.FromDays(7),
        "14d" => TimeSpan.FromDays(14),
        _ => TimeSpan.FromHours(24),
    };
}
