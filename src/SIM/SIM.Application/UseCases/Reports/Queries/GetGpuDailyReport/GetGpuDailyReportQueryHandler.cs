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
        var totalRange = ParseRange(request.Range);
        var bucketCount = GetBucketCount(request.Range);
        var now = DateTimeOffset.UtcNow;
        var since = now - totalRange;

        var rows = await _db.ContainerMetrics
            .AsNoTracking()
            .Where(m => m.ServerId == request.ServerId
                        && m.Timestamp >= since
                        && m.GpuMemoryUsedMb > 0)
            .Select(m => new ValueTuple<string, double, DateTimeOffset>(m.ContainerName, m.GpuMemoryUsedMb, m.Timestamp))
            .ToListAsync(ct);

        var bucketTicks = totalRange.Ticks / bucketCount;

        var containers = rows
            .Select(m => m.Item1)
            .Distinct()
            .OrderBy(n => n)
            .ToList();

        var grouped = rows
            .GroupBy(m =>
            {
                var bucket = (int)((m.Item3 - since).Ticks / bucketTicks);
                if (bucket >= bucketCount) bucket = bucketCount - 1;
                return (Bucket: bucket, ContainerName: m.Item1);
            })
            .ToDictionary(g => g.Key, g => g.ToList());

        var dataPoints = new List<GpuDailyDataPointDto>();
        for (var i = 0; i < bucketCount; i++)
        {
            var date = since.AddTicks(i * bucketTicks).ToString("o");
            foreach (var container in containers)
            {
                var key = (Bucket: i, ContainerName: container);
                if (grouped.TryGetValue(key, out var items))
                {
                    dataPoints.Add(new GpuDailyDataPointDto
                    {
                        Date = date,
                        ContainerName = container,
                        AvgGpuMemoryMb = Math.Round(items.Average(m => m.Item2), 1),
                        MaxGpuMemoryMb = Math.Round(items.Max(m => m.Item2), 1),
                    });
                }
                else
                {
                    dataPoints.Add(new GpuDailyDataPointDto
                    {
                        Date = date,
                        ContainerName = container,
                        AvgGpuMemoryMb = 0,
                        MaxGpuMemoryMb = 0,
                    });
                }
            }
        }

        return new GpuDailyReportResponse { DataPoints = dataPoints, Containers = containers };
    }

    private static int GetBucketCount(string range) => range.ToLowerInvariant() switch
    {
        "5m"  => 1,
        "15m" => 3,
        "30m" => 6,
        _     => 12,
    };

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
