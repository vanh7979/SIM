using System.Net.WebSockets;

namespace SIM.Domain.ValueObjects;

public sealed class TerminalConnection : IDisposable
{
    private bool _disposed;
    public string SignalRConnectionId { get; init; } = default!;
    public ClientWebSocket? Client { get; set; }
    public CancellationTokenSource Cancellation { get; set; } = new();
    
    public SemaphoreSlim SendLock { get; } = new(1, 1);

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        try { Cancellation.Cancel(); } catch { }
        try { Client?.Dispose(); } catch { }
        try { Cancellation.Dispose(); } catch { }
        try { SendLock.Dispose(); } catch { }
    }
}