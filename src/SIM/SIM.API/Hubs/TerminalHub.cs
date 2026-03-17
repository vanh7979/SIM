using Microsoft.AspNetCore.SignalR;
using SIM.API.Services;

namespace SIM.API.Hubs;

public class TerminalHub : Hub
{
    private readonly TerminalProxyService _terminalService;

    public TerminalHub(TerminalProxyService terminalService)
    {
        _terminalService = terminalService;
    }

    // FE gọi hàm này đầu tiên
    public async Task ConnectTerminal(Guid serverId)
    {
        // Tương lai: Bác query DB lấy IP của serverId ở đây
        // var server = await _dbContext.Servers.FindAsync(serverId);
        // string agentIp = server.IpAddress;
        
        string agentIp = "127.0.0.1"; // MOCK ĐỂ TEST TRƯỚC
        
        await _terminalService.OpenAsync(Context.ConnectionId, agentIp, Context.ConnectionAborted);    }

    // FE truyền phím bấm lên đây
    public async Task SendInput(string input)
    {
        await _terminalService.OpenAsync(Context.ConnectionId, input, Context.ConnectionAborted);
        
    }

    // FE báo resize lên đây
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