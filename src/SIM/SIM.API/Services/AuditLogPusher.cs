using Common.Application.DTOs;
using Common.Application.Interfaces;
using Microsoft.AspNetCore.SignalR;
using SIM.API.Hubs;

namespace SIM.API.Services;

public class AuditLogPusher : IAuditLogPusher
{
    private readonly IHubContext<AuditHub> _hub;

    public AuditLogPusher(IHubContext<AuditHub> hub) => _hub = hub;

    public void PushToAdmins(AuditLogDto log)
    {
        _ = _hub.Clients.Group("admins").SendAsync("ReceiveAuditLog", log);
    }
}
