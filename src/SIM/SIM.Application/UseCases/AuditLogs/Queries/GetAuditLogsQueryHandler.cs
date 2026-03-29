using Common.Application.DTOs;
using Common.Application.Interfaces;
using MediatR;
using SIM.Domain.Entities;

namespace SIM.Application.UseCases.AuditLogs.Queries;

public class GetAuditLogsQueryHandler : IRequestHandler<GetAuditLogsQuery, GetAuditLogsResult>
{
    private readonly IReadRepository<AuditLog> _repo;

    public GetAuditLogsQueryHandler(IReadRepository<AuditLog> repo) => _repo = repo;

    public async Task<GetAuditLogsResult> Handle(GetAuditLogsQuery request, CancellationToken ct)
    {
        var (items, total) = await _repo.SelectAsync<AuditLogDto>(q =>
        {
            if (!string.IsNullOrEmpty(request.Action))
                q = q.Where(a => a.Action == request.Action);

            if (!string.IsNullOrEmpty(request.Category))
                q = q.Where(a => a.Category == request.Category);

            if (!string.IsNullOrEmpty(request.Username))
                q = q.Where(a => a.Username.Contains(request.Username));

            if (request.ServerId.HasValue)
                q = q.Where(a => a.ServerId == request.ServerId);

            if (!string.IsNullOrEmpty(request.Status))
                q = q.Where(a => a.Status == request.Status);

            if (request.From.HasValue)
                q = q.Where(a => a.Timestamp >= request.From.Value);

            if (request.To.HasValue)
                q = q.Where(a => a.Timestamp <= request.To.Value);

            return q.OrderByDescending(a => a.Timestamp)
                    .Select(a => new AuditLogDto
                    {
                        Id         = a.Id,
                        Timestamp  = a.Timestamp,
                        Username   = a.Username,
                        UserId     = a.UserId,
                        Action     = a.Action,
                        Category   = a.Category,
                        Status     = a.Status,
                        ServerId   = a.ServerId,
                        ServerName = a.ServerName,
                        Resource   = a.Resource,
                        Metadata   = a.Metadata,
                        IpAddress  = a.IpAddress,
                    });
        }, request.Page, request.PageSize, ct);

        return new GetAuditLogsResult
        {
            Items      = items,
            Total      = total,
            Page       = request.Page,
            PageSize   = request.PageSize,
            TotalPages = (int)Math.Ceiling(total / (double)request.PageSize),
        };
    }
}
