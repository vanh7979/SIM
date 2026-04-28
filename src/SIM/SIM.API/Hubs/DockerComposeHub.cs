using System.Net.WebSockets;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Common.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using SIM.Application.Constants;
using SIM.Domain.Entities;

namespace SIM.API.Hubs;

[Authorize]
public class DockerComposeHub : Hub
{
    private static readonly HashSet<string> AllowedActions = ["up"];

    private static readonly Dictionary<string, string> AuditActionMap = new()
    {
        ["up"] = AuditActions.ComposeDeploy,
    };

    private static readonly JsonSerializerOptions SnakeCase = new()
    {
        PropertyNamingPolicy        = JsonNamingPolicy.SnakeCaseLower,
        PropertyNameCaseInsensitive = true,
    };

    private readonly IReadRepository<Server>         _serverRepo;
    private readonly IWriteRepository<DeployHistory> _historyRepo;
    private readonly IAuditLogService                _audit;

    public DockerComposeHub(
        IReadRepository<Server>         serverRepo,
        IWriteRepository<DeployHistory> historyRepo,
        IAuditLogService                audit)
    {
        _serverRepo  = serverRepo;
        _historyRepo = historyRepo;
        _audit       = audit;
    }

    /// <summary>
    /// Connects to the agent's compose stream WebSocket and forwards
    /// each output line to the caller until the process exits.
    ///
    /// Client listens for:
    ///   - ReceiveComposeOutput(string line)
    ///   - ReceiveComposeDone(int exitCode)
    ///   - ReceiveComposeError(string message)
    /// </summary>
    public async Task StartCompose(Guid serverId, string composeFile, string action, List<string> flags)
    {
        if (!AllowedActions.Contains(action))
        {
            await Clients.Caller.SendAsync("ReceiveComposeError", $"Invalid action: {action}");
            return;
        }

        var server = await _serverRepo.GetByIdAsync(serverId);
        if (server is null || string.IsNullOrEmpty(server.AgentUrl))
        {
            await Clients.Caller.SendAsync("ReceiveComposeError", "Server not found or AgentUrl not configured.");
            return;
        }

        var wsUrl = server.AgentUrl
            .TrimEnd('/')
            .Replace("https://", "wss://")
            .Replace("http://",  "ws://")
            + "/api/internal/docker/compose/stream";

        using var ws = new ClientWebSocket();

        try
        {
            await ws.ConnectAsync(new Uri(wsUrl), Context.ConnectionAborted);
        }
        catch (Exception ex)
        {
            await Clients.Caller.SendAsync("ReceiveComposeError", $"Cannot connect to agent: {ex.Message}");
            return;
        }

        // "up" must run detached — otherwise the process attaches to containers and never exits
        if (action == "up" && !flags.Contains("-d"))
            flags = [..flags, "-d"];

        // Send params to agent
        var payload = JsonSerializer.Serialize(
            new { compose_file = composeFile, action, flags },
            SnakeCase);

        await ws.SendAsync(
            Encoding.UTF8.GetBytes(payload),
            WebSocketMessageType.Text,
            endOfMessage: true,
            Context.ConnectionAborted);

        // Stream agent output → caller; collect lines for history
        var buffer     = new byte[8192];
        var msgBuilder = new StringBuilder();
        var outputLog  = new StringBuilder();

        while (ws.State == WebSocketState.Open)
        {
            WebSocketReceiveResult result;
            try
            {
                result = await ws.ReceiveAsync(buffer, Context.ConnectionAborted);
            }
            catch (OperationCanceledException)
            {
                await ws.CloseAsync(WebSocketCloseStatus.NormalClosure, "client disconnected", CancellationToken.None);
                return;
            }

            if (result.MessageType == WebSocketMessageType.Close)
                break;

            msgBuilder.Append(Encoding.UTF8.GetString(buffer, 0, result.Count));

            if (!result.EndOfMessage)
                continue;

            var json = msgBuilder.ToString();
            msgBuilder.Clear();

            var msg = JsonSerializer.Deserialize<AgentMessage>(json, SnakeCase);
            if (msg is null) continue;

            switch (msg.Type)
            {
                case "output":
                    var line = msg.Line ?? string.Empty;
                    outputLog.AppendLine(line);
                    await Clients.Caller.SendAsync("ReceiveComposeOutput", line);
                    break;

                case "done":
                    var exitCode = msg.ExitCode ?? -1;
                    await SaveResultAsync(serverId, server.Name, composeFile, action, exitCode, outputLog.ToString());
                    await Clients.Caller.SendAsync("ReceiveComposeDone", exitCode);
                    return;

                case "error":
                    var errMsg = msg.Message ?? "Unknown agent error";
                    await Clients.Caller.SendAsync("ReceiveComposeError", errMsg);
                    return;

                case "self_deploy":
                    var selfMsg = msg.Message ?? "Switched to safe redeploy mode.";
                    await Clients.Caller.SendAsync("ReceiveComposeSelfDeploy", selfMsg);
                    return;
            }
        }
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private async Task SaveResultAsync(
        Guid   serverId,
        string serverName,
        string composeFile,
        string action,
        int    exitCode,
        string stdout)
    {
        var username = GetUsername();
        var userId   = GetUserId();
        var success  = exitCode == 0;

        // Deploy history only for "up"
        if (action == "up")
        {
            await _historyRepo.AddAsync(new DeployHistory
            {
                ServerId   = serverId,
                FilePath   = composeFile,
                ExecutedBy = username,
                Success    = success,
                ExitCode   = exitCode,
                Stdout     = stdout,
            });
            await _historyRepo.SaveChangesAsync();
        }

        await _audit.LogAsync(
            action:     AuditActionMap[action],
            category:   AuditCategories.Docker,
            username:   username,
            userId:     userId,
            serverId:   serverId,
            serverName: serverName,
            resource:   composeFile,
            metadata:   new { composeFile, action, success, exitCode });
    }

    private string GetUsername() =>
        Context.User?.FindFirstValue("preferred_username")
        ?? Context.User?.FindFirstValue("name")
        ?? "unknown";

    private Guid? GetUserId() =>
        Guid.TryParse(Context.User?.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    private sealed record AgentMessage(
        [property: JsonPropertyName("type")]      string  Type,
        [property: JsonPropertyName("line")]      string? Line,
        [property: JsonPropertyName("exit_code")] int?    ExitCode,
        [property: JsonPropertyName("message")]   string? Message);
}
