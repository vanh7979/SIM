using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;
using SIM.Infrastructure.Persistence.DbContext;

namespace SIM.API.Filters;

/// <summary>
/// Validates that the current user has permission to access the target server.
/// Admin role bypasses this check. User role must have a matching UserServerPermission record.
/// ServerId is resolved from route → query string → request body (in that order).
/// </summary>
[AttributeUsage(AttributeTargets.Method | AttributeTargets.Class)]
public class RequireServerAccessAttribute : Attribute, IAsyncActionFilter
{
    private readonly string _paramName;

    public RequireServerAccessAttribute(string paramName = "serverId")
    {
        _paramName = paramName;
    }

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var user = context.HttpContext.User;
        var role = user.FindFirstValue(ClaimTypes.Role);

        if (role == "Admin")
        {
            await next();
            return;
        }

        var serverId = ResolveServerId(context);
        if (serverId is null)
        {
            await next();
            return;
        }

        var userIdStr = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(userIdStr, out var userId))
        {
            context.Result = new ObjectResult(new { message = "Unauthorized." })
            {
                StatusCode = StatusCodes.Status401Unauthorized
            };
            return;
        }

        var db = context.HttpContext.RequestServices.GetRequiredService<SimDbContext>();
        var hasAccess = await db.UserServerPermissions
            .AnyAsync(p => p.UserId == userId && p.ServerId == serverId.Value);

        if (!hasAccess)
        {
            context.Result = new ObjectResult(new { message = "You do not have permission to access this server." })
            {
                StatusCode = StatusCodes.Status403Forbidden
            };
            return;
        }

        await next();
    }

    private Guid? ResolveServerId(ActionExecutingContext context)
    {
        // 1. Route values (e.g. /metrics/{serverId})
        if (context.RouteData.Values.TryGetValue(_paramName, out var routeVal)
            && Guid.TryParse(routeVal?.ToString(), out var fromRoute))
            return fromRoute;

        // 2. Query string (e.g. ?serverId=...)
        if (context.HttpContext.Request.Query.TryGetValue(_paramName, out var queryVal)
            && Guid.TryParse(queryVal.FirstOrDefault(), out var fromQuery))
            return fromQuery;

        // 3. Body / command object via ActionArguments
        foreach (var arg in context.ActionArguments.Values)
        {
            if (arg is null) continue;
            var prop = arg.GetType().GetProperty("ServerId");
            if (prop?.GetValue(arg) is Guid fromBody)
                return fromBody;
        }

        return null;
    }
}
