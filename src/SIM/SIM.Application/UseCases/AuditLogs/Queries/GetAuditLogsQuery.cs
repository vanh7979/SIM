using Common.Application.DTOs;
using Common.Application.Models;
using MediatR;

namespace SIM.Application.UseCases.AuditLogs.Queries;

public class GetAuditLogsQuery : PagedQuery, IRequest<PagedResult<AuditLogDto>>
{
    public string? Action { get; set; }
    public string? Category { get; set; }
    public Guid? ServerId { get; set; }
    public string? Status { get; set; }
    public DateTimeOffset? From { get; set; }
    public DateTimeOffset? To { get; set; }
}