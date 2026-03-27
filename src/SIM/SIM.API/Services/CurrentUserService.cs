using System.Security.Claims;
using Common.Application.Interfaces;

namespace SIM.API.Services;

public class CurrentUserService : ICurrentUserService
{
    private readonly IHttpContextAccessor _http;

    public CurrentUserService(IHttpContextAccessor http) => _http = http;

    public Guid? UserId => Guid.TryParse(
        _http.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    public string? Username => _http.HttpContext?.User.FindFirstValue(ClaimTypes.Name);

    public string? IpAddress => _http.HttpContext?.Connection.RemoteIpAddress?.ToString();
}
