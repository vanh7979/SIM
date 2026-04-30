using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.UseCases.Reports.DTOs;
using SIM.Infrastructure.Persistence.DbContext;

namespace SIM.Application.UseCases.Reports.Queries.GetGpuReport;

public class GetGpuReportQueryHandler
    : IRequestHandler<GetGpuReportQuery, GpuReportResponse>
{
    private readonly SimDbContext _db;

    public GetGpuReportQueryHandler(SimDbContext db) => _db = db;

    public async Task<GpuReportResponse> Handle(
        GetGpuReportQuery request, CancellationToken ct)
    {
        var since = DateTimeOffset.UtcNow - ParseRange(request.Range);

        var rawContainerUsage = await _db.ContainerMetrics
            .AsNoTracking()
            .Where(m => m.ServerId == request.ServerId
                        && m.Timestamp >= since
                        && m.GpuMemoryUsedMb > 0)
            .GroupBy(m => m.ContainerName)
            .Select(g => new
            {
                ContainerName = g.Key,
                AvgMem = g.Average(m => m.GpuMemoryUsedMb),
                MaxMem = g.Max(m => m.GpuMemoryUsedMb),
                DataPoints = g.Count(),
            })
            .ToListAsync(ct);

        var containerUsage = rawContainerUsage
            .OrderByDescending(c => c.AvgMem)
            .Select(c => new GpuContainerUsageDto
            {
                ContainerName = c.ContainerName,
                AvgGpuMemoryMb = Math.Round(c.AvgMem, 1),
                MaxGpuMemoryMb = Math.Round(c.MaxMem, 1),
                DataPoints = c.DataPoints,
            })
            .ToList();

        return new GpuReportResponse
        {
            ContainerUsage = containerUsage,
            HasGpuData = containerUsage.Count > 0,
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
