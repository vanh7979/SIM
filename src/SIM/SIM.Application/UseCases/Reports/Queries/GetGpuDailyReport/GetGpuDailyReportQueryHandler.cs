using MediatR;
using Microsoft.EntityFrameworkCore;
using SIM.Application.UseCases.Reports.DTOs;
using SIM.Infrastructure.Persistence.DbContext;

namespace SIM.Application.UseCases.Reports.Queries.GetGpuDailyReport;

public class GetGpuDailyReportQueryHandler
    : IRequestHandler<GetGpuDailyReportQuery, GpuDailyReportResponse>
{
    private readonly SimDbContext _db;

    public GetGpuDailyReportQueryHandler(SimDbContext db) => _db = db;

    public async Task<GpuDailyReportResponse> Handle(
        GetGpuDailyReportQuery request, CancellationToken ct)
    {
        var since = DateTimeOffset.UtcNow - ParseRange(request.Range);

        var rows = await _db.ContainerMetrics
            .AsNoTracking()
            .Where(m => m.ServerId == request.ServerId
                        && m.Timestamp >= since
                        && m.GpuMemoryUsedMb > 0)
            .Select(m => new ValueTuple<string, double, DateTimeOffset>(m.ContainerName, m.GpuMemoryUsedMb, m.Timestamp))
            .ToListAsync(ct);

        var grouping = ShouldGroupByHour(request.Range)
            ? GroupByHour(rows)
            : GroupByDay(rows);

        var dataPoints = grouping
            .OrderBy(d => d.Date)
            .ThenBy(d => d.ContainerName)
            .ToList();

        var containers = dataPoints
            .Select(d => d.ContainerName)
            .Distinct()
            .OrderBy(n => n)
            .ToList();

        return new GpuDailyReportResponse { DataPoints = dataPoints, Containers = containers };
    }

    private static bool ShouldGroupByHour(string range) => range.ToLowerInvariant() switch
    {
        "5m" or "15m" or "30m" or "1h" or "6h" => true,
        _ => false,
    };

    private static List<GpuDailyDataPointDto> GroupByHour(List<(string ContainerName, double GpuMemoryUsedMb, DateTimeOffset Timestamp)> rows)
    {
        return rows
            .GroupBy(m => new { Hour = new DateTime(m.Timestamp.UtcDateTime.Year, m.Timestamp.UtcDateTime.Month, m.Timestamp.UtcDateTime.Day, m.Timestamp.UtcDateTime.Hour, 0, 0), m.ContainerName })
            .Select(g => new GpuDailyDataPointDto
            {
                Date = g.Key.Hour.ToString("yyyy-MM-dd HH:00"),
                ContainerName = g.Key.ContainerName,
                AvgGpuMemoryMb = Math.Round(g.Average(m => m.GpuMemoryUsedMb), 1),
                MaxGpuMemoryMb = Math.Round(g.Max(m => m.GpuMemoryUsedMb), 1),
            })
            .ToList();
    }

    private static List<GpuDailyDataPointDto> GroupByDay(List<(string ContainerName, double GpuMemoryUsedMb, DateTimeOffset Timestamp)> rows)
    {
        return rows
            .GroupBy(m => new { Date = m.Timestamp.UtcDateTime.Date, m.ContainerName })
            .Select(g => new GpuDailyDataPointDto
            {
                Date = g.Key.Date.ToString("yyyy-MM-dd"),
                ContainerName = g.Key.ContainerName,
                AvgGpuMemoryMb = Math.Round(g.Average(m => m.GpuMemoryUsedMb), 1),
                MaxGpuMemoryMb = Math.Round(g.Max(m => m.GpuMemoryUsedMb), 1),
            })
            .ToList();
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
