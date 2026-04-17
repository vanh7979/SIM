using Serilog.Core;
using Serilog.Events;

namespace SIM.API.Logging;

public sealed class LongLogEnricher : ILogEventEnricher
{
    private readonly int _limit;

    public LongLogEnricher(int limit) => _limit = limit;

    public void Enrich(LogEvent logEvent, ILogEventPropertyFactory propertyFactory)
    {
        var rendered = logEvent.RenderMessage();
        if (rendered.Length > _limit)
            logEvent.AddPropertyIfAbsent(propertyFactory.CreateProperty("IsLongLog", true));
    }
}
