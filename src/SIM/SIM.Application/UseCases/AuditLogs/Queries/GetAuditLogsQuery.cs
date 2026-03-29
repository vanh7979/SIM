using Common.Application.DTOs;
using MediatR;

namespace SIM.Application.UseCases.AuditLogs.Queries;

public class GetAuditLogsQuery : IRequest<GetAuditLogsResult>
{
    public int     Page       { get; set; } = 1;
    public int     PageSize   { get; set; } = 50;
    public string? Action     { get; set; }
    public string? Category   { get; set; }
    public string? Username   { get; set; }
    public Guid?   ServerId   { get; set; }
    public string? Status     { get; set; }
    public DateTimeOffset? From { get; set; }
    public DateTimeOffset? To   { get; set; }
}

public class GetAuditLogsResult
{
    public List<AuditLogDto> Items      { get; set; } = [];
    public int               Total      { get; set; }
    public int               Page       { get; set; }
    public int               PageSize   { get; set; }
    public int               TotalPages { get; set; }
}
