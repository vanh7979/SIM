using System.Security.Claims;
using Common.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using SIM.Application.Constants;
using SIM.API.Services;
using SIM.Domain.Entities;
using SIM.Infrastructure.Services;

namespace SIM.API.Hubs;

[Authorize]
public class TerminalHub : Hub
{
    private readonly TerminalProxyService    _terminalService;
    private readonly IReadRepository<Server> _serverRepo;
    private readonly IAuditLogService        _audit;
    private readonly TerminalCommandBuffer   _buffer;

    public TerminalHub(
        TerminalProxyService    terminalService,
        IReadRepository<Server> serverRepo,
        IAuditLogService        audit,
        TerminalCommandBuffer   buffer)
    {
        _terminalService = terminalService;
        _serverRepo      = serverRepo;
        _audit           = audit;
        _buffer          = buffer;
    }

    public async Task ConnectTerminal(Guid serverId)
    {
        var server = await _serverRepo.GetByIdAsync(serverId);

        if (server == null || string.IsNullOrEmpty(server.AgentUrl))
        {
            await Clients.Caller.SendAsync("TerminalError", "Server does not exist or AgentUrl is not configured.");
            return;
        }

        _buffer.RegisterSession(Context.ConnectionId, server.Id, server.Name);

        await _terminalService.OpenAsync(Context.ConnectionId, server.AgentUrl, Context.ConnectionAborted);

        await _audit.LogAsync(
            action:     AuditActions.TerminalConnect,
            category:   AuditCategories.Terminal,
            username:   GetUsername(),
            userId:     GetUserId(),
            serverId:   server.Id,
            serverName: server.Name,
            sessionId:  Context.ConnectionId);
    }

    public async Task SendInput(string input)
    {
        await _terminalService.SendInputAsync(Context.ConnectionId, input, Context.ConnectionAborted);

        var command = _buffer.FlushIfEnter(Context.ConnectionId, input);
        if (command is not null)
        {
            var session = _buffer.GetSession(Context.ConnectionId);

            await _audit.LogAsync(
                action:     AuditActions.TerminalCommand,
                category:   AuditCategories.Terminal,
                username:   GetUsername(),
                userId:     GetUserId(),
                serverId:   session?.ServerId,
                serverName: session?.ServerName,
                sessionId:  Context.ConnectionId,
                command:    command,
                metadata:   new { command });
        }
    }

    public async Task ResizeTerminal(int rows, int cols)
    {
        await _terminalService.ResizeTerminalAsync(Context.ConnectionId, rows, cols, Context.ConnectionAborted);
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var session = _buffer.GetSession(Context.ConnectionId);

        if (session.HasValue)
        {
            await _audit.LogAsync(
                action:     AuditActions.TerminalDisconnect,
                category:   AuditCategories.Terminal,
                username:   GetUsername(),
                userId:     GetUserId(),
                serverId:   session.Value.ServerId,
                serverName: session.Value.ServerName,
                sessionId:  Context.ConnectionId);
        }

        _buffer.Remove(Context.ConnectionId);
        await _terminalService.CloseAsync(Context.ConnectionId);
        await base.OnDisconnectedAsync(exception);
    }

    private string GetUsername() =>
        Context.User?.FindFirstValue("preferred_username")
        ?? Context.User?.FindFirstValue("name")
        ?? "unknown";

    private Guid? GetUserId() =>
        Guid.TryParse(Context.User?.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;
}
