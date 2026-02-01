using Common.Infrastructure.Services;


namespace SIM.API.BackgroundJobs;

public class MonitoringWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<MonitoringWorker> _logger;

    public MonitoringWorker(
        IServiceScopeFactory scopeFactory,
        ILogger<MonitoringWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("🚀 MonitoringWorker STARTED");

        while (!stoppingToken.IsCancellationRequested)
        {
            _logger.LogInformation("⏱ Monitoring tick");

            try
            {
                using var scope = _scopeFactory.CreateScope();
                var monitoringService =
                    scope.ServiceProvider.GetRequiredService<MonitoringService>();

                await monitoringService.CheckAsync(stoppingToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "MonitoringWorker error");
            }

            await Task.Delay(TimeSpan.FromSeconds(15), stoppingToken);
        }
    }
}