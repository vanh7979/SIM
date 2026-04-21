using SIM.Application.Models;

namespace SIM.Application.Interfaces;

public interface IRedeployJobQueue
{
    bool TryEnqueue(AgentJob job);
    IAsyncEnumerable<AgentJob> ConsumeAsync(CancellationToken ct);
}
