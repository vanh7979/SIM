using Common.Application.Interfaces;
using Microsoft.AspNetCore.SignalR;
using SIM.API.Services;
using SIM.Domain.Entities;

namespace SIM.API.Hubs;

public class TerminalHub : Hub
{
    private readonly TerminalProxyService _terminalService;
    private readonly IReadRepository<Server> _serverRepo; 

    public TerminalHub(TerminalProxyService terminalService, IReadRepository<Server> serverRepo)
    {
        _terminalService = terminalService;
        _serverRepo = serverRepo;
    }

    // FE gọi hàm này đầu tiên
    public async Task ConnectTerminal(Guid serverId)
    {
        // 2. Query DB thật để lấy thông tin Server
        var server = await _serverRepo.GetByIdAsync(serverId);
        
        if (server == null || string.IsNullOrEmpty(server.AgentUrl))
        {
            await Clients.Caller.SendAsync("TerminalError", "Server không tồn tại hoặc chưa cấu hình AgentUrl");
            return;
        }

        await _terminalService.OpenAsync(Context.ConnectionId, server.AgentUrl, Context.ConnectionAborted);
    }

    public async Task SendInput(string input)
    {
        await _terminalService.SendInputAsync(Context.ConnectionId, input, Context.ConnectionAborted);
    }

    public async Task ResizeTerminal(int rows, int cols)
    {
        await _terminalService.ResizeTerminalAsync(Context.ConnectionId, rows, cols, Context.ConnectionAborted);
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        await _terminalService.CloseAsync(Context.ConnectionId);
        await base.OnDisconnectedAsync(exception);
    }
}