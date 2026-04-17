using Serilog.Core;
using Serilog.Events;

namespace SIM.API.Logging;

public class LongLogEnricher : ILogEventEnricher
{
    private readonly int _maxLength;

    public LongLogEnricher(int maxLength) => _maxLength = maxLength;

    public void Enrich(LogEvent logEvent, ILogEventPropertyFactory propertyFactory)
    {
        var rendered = logEvent.RenderMessage();
        if (rendered.Length > _maxLength)
            logEvent.AddPropertyIfAbsent(propertyFactory.CreateProperty("IsLongLog", true));
    }
}
