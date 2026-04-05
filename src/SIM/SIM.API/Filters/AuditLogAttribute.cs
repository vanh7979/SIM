using System.Security.Claims;
using Common.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using SIM.Domain.Entities;

namespace SIM.API.Filters;

[AttributeUsage(AttributeTargets.Method)]
public class AuditLogAttribute : Attribute, IAsyncActionFilter
{
    private readonly string _action;
    private readonly string _category;
    private readonly bool   _serverIdFromRoute;
    private readonly bool   _serverIdFromResponse;

    public AuditLogAttribute(string action, string category, bool serverIdFromRoute = false, bool serverIdFromResponse = false)
    {
        _action               = action;
        _category             = category;
        _serverIdFromRoute    = serverIdFromRoute;
        _serverIdFromResponse = serverIdFromResponse;
    }

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var executed = await next();

        if (executed.Exception is not null) return;

        var statusCode = executed.Result switch
        {
            ObjectResult     r => r.StatusCode ?? context.HttpContext.Response.StatusCode,
            StatusCodeResult r => r.StatusCode,
            _                  => context.HttpContext.Response.StatusCode
        };

        var status    = statusCode < 400 ? "success" : "failed";
        var httpUser  = context.HttpContext.User;
        var username  = httpUser.FindFirstValue(ClaimTypes.Name) ?? "unknown";
        var userId    = Guid.TryParse(httpUser.FindFirstValue(ClaimTypes.NameIdentifier), out var uid)
                            ? uid : (Guid?)null;
        var ipAddress = context.HttpContext.Connection.RemoteIpAddress?.ToString();

        Guid? serverId = null;

        if (_serverIdFromRoute &&
            context.RouteData.Values.TryGetValue("id", out var routeId) &&
            Guid.TryParse(routeId?.ToString(), out var sid))
        {
            serverId = sid;
        }
        else if (_serverIdFromResponse &&
                 executed.Result is ObjectResult { Value: { } responseValue })
        {
            var idProp = responseValue.GetType().GetProperty("id")
                      ?? responseValue.GetType().GetProperty("Id");
            if (idProp?.GetValue(responseValue) is Guid responseGuid)
                serverId = responseGuid;
        }

        string? serverName = null;
        if (serverId.HasValue)
        {
            var serverRepo = context.HttpContext.RequestServices
                .GetService<IReadRepository<Server>>();
            var server = await serverRepo!.GetByIdAsync(serverId.Value);
            serverName = server?.Name;
        }

        var audit = context.HttpContext.RequestServices.GetRequiredService<IAuditLogService>();

        await audit.LogAsync(
            action:     _action,
            category:   _category,
            username:   username,
            userId:     userId,
            serverId:   serverId,
            serverName: serverName,
            ipAddress:  ipAddress,
            status:     status);
    }
}