using System.Collections.Concurrent;
using System.Text;

namespace SIM.Infrastructure.Services;

/// <summary>
/// Singleton service that buffers terminal input per connection and tracks session metadata.
/// Detects Enter key (\r or \n) to flush and return the completed command line.
/// </summary>
public class TerminalCommandBuffer
{
    private readonly ConcurrentDictionary<string, StringBuilder>          _buffers  = new();
    private readonly ConcurrentDictionary<string, (Guid ServerId, string ServerName)> _sessions = new();

    public void RegisterSession(string connectionId, Guid serverId, string serverName)
    {
        _sessions[connectionId] = (serverId, serverName);
        _buffers.TryAdd(connectionId, new StringBuilder());
    }

    public (Guid ServerId, string ServerName)? GetSession(string connectionId)
        => _sessions.TryGetValue(connectionId, out var s) ? s : null;

    /// <summary>
    /// Appends input to the buffer. Returns the completed command if Enter was pressed,
    /// null otherwise. Handles backspace (\x7f / \b) correctly.
    /// </summary>
    public string? FlushIfEnter(string connectionId, string input)
    {
        var buffer = _buffers.GetOrAdd(connectionId, _ => new StringBuilder());

        foreach (var ch in input)
        {
            if (ch == '\r' || ch == '\n')
            {
                var command = buffer.ToString().Trim();
                buffer.Clear();
                if (!string.IsNullOrWhiteSpace(command))
                    return command;
            }
            else if (ch == '\x7f' || ch == '\b')
            {
                if (buffer.Length > 0) buffer.Length--;
            }
            else
            {
                buffer.Append(ch);
            }
        }

        return null;
    }

    public void Remove(string connectionId)
    {
        _buffers.TryRemove(connectionId, out _);
        _sessions.TryRemove(connectionId, out _);
    }
}
