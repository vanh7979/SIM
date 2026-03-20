using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR;
using SIM.API.Hubs;
using SIM.Domain.ValueObjects;

namespace SIM.API.Services;

public class TerminalProxyService
{
    private readonly ConcurrentDictionary<string, TerminalConnection> _conns = new();
    private readonly IHubContext<TerminalHub> _hub;
    private readonly ILogger<TerminalProxyService> _logger;

    public TerminalProxyService(IHubContext<TerminalHub> hub, ILogger<TerminalProxyService> logger)
    {
        _hub = hub;
        _logger = logger;
    }

    public async Task OpenAsync(string signalRConnectionId, string agentHttpUrl, CancellationToken ct)
    {
        if (_conns.ContainsKey(signalRConnectionId)) return;

        var proxy = new TerminalConnection { SignalRConnectionId = signalRConnectionId };
        if (!_conns.TryAdd(signalRConnectionId, proxy)) return;

        try
        {
            proxy.Client = new ClientWebSocket();
            proxy.Cancellation = CancellationTokenSource.CreateLinkedTokenSource(ct);

            // 1. Chọc thẳng xuống con Agent Python
            string wsBaseUrl = agentHttpUrl.Replace("http://", "ws://").Replace("https://", "wss://");
            wsBaseUrl = wsBaseUrl.TrimEnd('/');
            
            string fullWsUrl = $"{wsBaseUrl}/api/internal/terminal";
            var wsUri = new Uri(fullWsUrl);
            
            _logger.LogInformation("Đang chọc WebSocket tới Agent: {Url}", fullWsUrl);

            await proxy.Client.ConnectAsync(wsUri, proxy.Cancellation.Token);
            
            _ = Task.Run(() => ReceiverLoopAsync(proxy), CancellationToken.None);

            await _hub.Clients.Client(signalRConnectionId).SendAsync("TerminalReady", ct);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Không thể kết nối tới Agent URL {Url}", agentHttpUrl);
            await CloseAsync(signalRConnectionId);
            await _hub.Clients.Client(signalRConnectionId).SendAsync("TerminalError", "Agent Offline");
        }
    }

    // Đóng gói JSON {"type": "input", "data": "ls -la\n"}
    public async Task SendInputAsync(string signalRConnectionId, string input, CancellationToken ct)
    {
        var payload = JsonSerializer.Serialize(new { type = "input", data = input });
        _logger.LogInformation("Sending input to agent: {Input}", input);
        await SendToAgentAsync(signalRConnectionId, payload, ct);
    }

    // Đóng gói JSON {"type": "resize", "rows": 40, "cols": 120}
    public async Task ResizeTerminalAsync(string signalRConnectionId, int rows, int cols, CancellationToken ct)
    {
        var payload = JsonSerializer.Serialize(new { type = "resize", rows, cols });
        await SendToAgentAsync(signalRConnectionId, payload, ct);
    }

    private async Task SendToAgentAsync(string signalRConnectionId, string jsonPayload, CancellationToken ct)
    {
        if (!_conns.TryGetValue(signalRConnectionId, out var proxy) || proxy.Client?.State != WebSocketState.Open)
            return;
        _logger.LogInformation("WebSocket state: {State}", proxy.Client.State);

        await proxy.SendLock.WaitAsync(ct);
        try
        {
            var bytes = Encoding.UTF8.GetBytes(jsonPayload);
            await proxy.Client.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, ct);
        }
        finally
        {
            proxy.SendLock.Release();
        }
    }

    public async Task CloseAsync(string signalRConnectionId)
    {
        if (_conns.TryRemove(signalRConnectionId, out var proxy))
        {
            try
            {
                await proxy.Cancellation.CancelAsync();
                if (proxy.Client?.State == WebSocketState.Open)
                    await proxy.Client.CloseOutputAsync(WebSocketCloseStatus.NormalClosure, "Closed",
                        CancellationToken.None);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "ReceiverLoop error for {Id}", proxy.SignalRConnectionId);
            }
            finally { proxy.Dispose(); }
        }
    }

    private async Task ReceiverLoopAsync(TerminalConnection proxy)
    {
        var buffer = new byte[8192];
        var ct = proxy.Cancellation.Token;

        try
        {
            while (!ct.IsCancellationRequested && proxy.Client!.State == WebSocketState.Open)
            {
                using var ms = new MemoryStream();
                WebSocketReceiveResult res;
                do
                {
                    res = await proxy.Client.ReceiveAsync(new ArraySegment<byte>(buffer), ct);
                    if (res.Count > 0) ms.Write(buffer, 0, res.Count);
                } while (!res.EndOfMessage);

                if (res.MessageType == WebSocketMessageType.Close) break;

                // 3. Có Log từ Linux -> Bắn lên React Frontend
                if (res.MessageType == WebSocketMessageType.Text)
                {
                    string output = Encoding.UTF8.GetString(ms.ToArray());
                    await _hub.Clients.Client(proxy.SignalRConnectionId).SendAsync("ReceiveTerminalOutput", output, ct);
                }
            }
        }
        catch { }
        finally
        {
            await CloseAsync(proxy.SignalRConnectionId);
            await _hub.Clients.Client(proxy.SignalRConnectionId).SendAsync("TerminalClosed", ct);
        }
    }
}