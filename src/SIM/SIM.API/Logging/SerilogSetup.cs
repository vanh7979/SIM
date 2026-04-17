using Serilog;
using Serilog.Events;
using Serilog.Formatting.Compact;
using Serilog.Sinks.OpenTelemetry;

namespace SIM.API.Logging;

public static class SerilogSetup
{
    public static void Configure(HostBuilderContext ctx, LoggerConfiguration cfg)
    {
        var env          = ctx.HostingEnvironment;
        var otlpEndpoint = ctx.Configuration["OtlpEndpoint"] ?? string.Empty;
        var longLogLimit = env.IsProduction() ? 50_000 : 10_000;

        cfg
            .MinimumLevel.Information()
            .MinimumLevel.Override("Microsoft",                                      LogEventLevel.Warning)
            .MinimumLevel.Override("Microsoft.EntityFrameworkCore.Database.Command", LogEventLevel.Warning)
            .MinimumLevel.Override("System.Net.Http.HttpClient",                    LogEventLevel.Warning)
            .MinimumLevel.Override("Common.Infrastructure.Services.MonitoringService", LogEventLevel.Warning)
            .MinimumLevel.Override("SIM.API.BackgroundJobs.MonitoringWorker",          LogEventLevel.Warning)
            .Enrich.FromLogContext()
            .Enrich.With(new LongLogEnricher(longLogLimit));

        // Console — human-readable in dev, CompactJSON in prod; drops long logs
        cfg.WriteTo.Logger(lc =>
        {
            lc.Filter.ByExcluding(IsLong);
            if (env.IsProduction())
                lc.WriteTo.Console(new CompactJsonFormatter());
            else
                lc.WriteTo.Console();
        });

        // File — rolling daily, keeps everything including long logs for post-mortem
        cfg.WriteTo.File(
            formatter:               new CompactJsonFormatter(),
            path:                    "Logs/sim-api-.json",
            rollingInterval:         RollingInterval.Day,
            retainedFileCountLimit:  7,
            fileSizeLimitBytes:      100L * 1024 * 1024,
            rollOnFileSizeLimit:     true);

        // OTLP → Alloy → Loki — prod only, drops long logs
        if (!string.IsNullOrWhiteSpace(otlpEndpoint))
        {
            cfg.WriteTo.Logger(lc =>
            {
                lc.Filter.ByExcluding(IsLong);
                lc.WriteTo.OpenTelemetry(o =>
                {
                    o.Endpoint  = otlpEndpoint;
                    o.Protocol  = OtlpProtocol.Grpc;
                    o.ResourceAttributes = new Dictionary<string, object>
                    {
                        ["service.name"] = "sim-api"
                    };
                });
            });
        }
    }

    private static bool IsLong(LogEvent e) =>
        e.Properties.TryGetValue("IsLongLog", out var v) && v is ScalarValue { Value: true };
}
