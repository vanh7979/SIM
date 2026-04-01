using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SIM.Application.UseCases.AuditLogs.Queries;

namespace SIM.API.Controllers;

[Route("audit-logs")]
[ApiController]
[Authorize(Roles = "Admin")]
public class AuditLogsController : ControllerBase
{
    private readonly ISender _sender;

    public AuditLogsController(ISender sender) => _sender = sender;

    [HttpGet]
    public async Task<IActionResult> GetAuditLogs(
        [FromQuery] string? search = null,
        [FromQuery] string? action = null,
        [FromQuery] string? category = null,
        [FromQuery] Guid? serverId = null,
        [FromQuery] string? status = null,
        [FromQuery] DateTimeOffset? from = null,
        [FromQuery] DateTimeOffset? to = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 50,
        CancellationToken ct = default)
    {
        var result = await _sender.Send(new GetAuditLogsQuery
        {
            Search = search,
            Action = action,
            Category = category,
            ServerId = serverId,
            Status = status,
            From = from,
            To = to,
            Page = page,
            PageSize = pageSize,
        }, ct);

        return Ok(result);
    }
}