using Microsoft.Extensions.DependencyInjection;

namespace SIM.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        return services;
    }
}
