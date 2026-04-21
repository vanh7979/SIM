using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using Common.Infrastructure.Configuration;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Options;
using SIM.API.Hubs;
using SIM.Domain.ValueObjects;

namespace SIM.API.Services;

public class TerminalProxyService
{
    private readonly ConcurrentDictionary<string, TerminalConnection> _conns = new();
    private readonly IHubContext<TerminalHub>                         _hub;
    private readonly ILogger<TerminalProxyService>                    _logger;
    private readonly string                                           _apiKey;

    public TerminalProxyService(
        IHubContext<TerminalHub>    hub,
        ILogger<TerminalProxyService> logger,
        IOptions<AgentOptions>      agentOptions)
    {
        _hub    = hub;
        _logger = logger;
        _apiKey = agentOptions.Value.ApiKey;
    }

    public async Task OpenAsync(string signalRConnectionId, string agentHttpUrl, CancellationToken ct)
    {
        if (_conns.ContainsKey(signalRConnectionId)) return;

        var proxy = new TerminalConnection { SignalRConnectionId = signalRConnectionId };
        if (!_conns.TryAdd(signalRConnectionId, proxy)) return;

        try
        {
            proxy.Client = new ClientWebSocket();
            proxy.Cancellation = new CancellationTokenSource();

            string wsBaseUrl = agentHttpUrl.Replace("http://", "ws://").Replace("https://", "wss://");
            wsBaseUrl = wsBaseUrl.TrimEnd('/');

            string fullWsUrl = $"{wsBaseUrl}/api/internal/terminal?api_key={Uri.EscapeDataString(_apiKey)}";
            var wsUri = new Uri(fullWsUrl);
            
            _logger.LogInformation("Connecting WebSocket to Agent: {Url}", fullWsUrl);

            await proxy.Client.ConnectAsync(wsUri, proxy.Cancellation.Token);
            
            _ = Task.Run(() => ReceiverLoopAsync(proxy), CancellationToken.None);

            await _hub.Clients.Client(signalRConnectionId).SendAsync("TerminalReady", ct);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to connect to Agent URL {Url}", agentHttpUrl);
            await CloseAsync(signalRConnectionId);
            await _hub.Clients.Client(signalRConnectionId).SendAsync("TerminalError", "Agent Offline");
        }
    }

    // Sends JSON payload: {"type": "input", "data": "..."}
    public async Task SendInputAsync(string signalRConnectionId, string input, CancellationToken ct)
    {
        var payload = JsonSerializer.Serialize(new { type = "input", data = input });
        _logger.LogInformation("Sending input to agent: {Input}", input);
        await SendToAgentAsync(signalRConnectionId, payload, ct);
    }

    // Sends JSON payload: {"type": "resize", "rows": N, "cols": N}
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

                if (res.MessageType == WebSocketMessageType.Text)
                {
                    string output = Encoding.UTF8.GetString(ms.ToArray());
                    _logger.LogInformation("[ReceiverLoop] Got from agent: {Output}", output);
                    await _hub.Clients.Client(proxy.SignalRConnectionId)
                        .SendAsync("ReceiveTerminalOutput", output, ct);
                }
            }
        }
        catch (OperationCanceledException)
        {
        }
        catch (Exception ex)  
        {
            _logger.LogError(ex, "[ReceiverLoop] crashed for {Id}", proxy.SignalRConnectionId);
        }
        finally
        {
            await CloseAsync(proxy.SignalRConnectionId);
            await _hub.Clients.Client(proxy.SignalRConnectionId).SendAsync("TerminalClosed", ct);
        }
    }
}