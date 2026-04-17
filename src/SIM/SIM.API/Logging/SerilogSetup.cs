using Serilog;
using Serilog.Events;
using Serilog.Formatting.Compact;
using Serilog.Sinks.OpenTelemetry;

namespace SIM.API.Logging;

public static class SerilogSetup
{
    public static void Configure(WebApplicationBuilder builder)
    {
        var otlpEndpoint  = builder.Configuration["Serilog:OtlpEndpoint"];
        var maxLength     = builder.Configuration.GetValue("Serilog:LongLogMaxLength", 50_000);
        var isDev         = builder.Environment.IsDevelopment();

        builder.Host.UseSerilog((ctx, lc) =>
        {
            lc.ReadFrom.Configuration(ctx.Configuration)
              .Enrich.FromLogContext()
              .Enrich.With(new LongLogEnricher(maxLength));

            // Console — plain text (dev) / compact JSON (prod), bỏ LongLog
            if (isDev)
            {
                lc.WriteTo.Logger(sub => sub
                    .Filter.ByExcluding(e => e.Properties.ContainsKey("IsLongLog"))
                    .WriteTo.Console());
            }
            else
            {
                lc.WriteTo.Logger(sub => sub
                    .Filter.ByExcluding(e => e.Properties.ContainsKey("IsLongLog"))
                    .WriteTo.Console(new CompactJsonFormatter()));
            }

            // File — JSON, rolling daily, giữ 7 ngày, nhận cả LongLog để debug
            lc.WriteTo.File(
                new CompactJsonFormatter(),
                path: "Logs/sim-api-.json",
                rollingInterval: RollingInterval.Day,
                retainedFileCountLimit: 7,
                fileSizeLimitBytes: 100 * 1024 * 1024); // 100 MB hard cap

            // OTLP → Grafana Alloy (chỉ prod khi có endpoint), bỏ LongLog
            if (!string.IsNullOrEmpty(otlpEndpoint))
            {
                lc.WriteTo.Logger(sub => sub
                    .Filter.ByExcluding(e => e.Properties.ContainsKey("IsLongLog"))
                    .WriteTo.OpenTelemetry(opts =>
                    {
                        opts.Endpoint  = otlpEndpoint;
                        opts.Protocol  = OtlpProtocol.Grpc;
                        opts.ResourceAttributes = new Dictionary<string, object>
                        {
                            ["service.name"] = "sim-api"
                        };
                    }));
            }
        });
    }
}
