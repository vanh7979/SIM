using System.Threading.Channels;
using SIM.Application.Interfaces;
using SIM.Application.Models;

namespace SIM.API.BackgroundJobs;

public sealed class RedeployJobQueue : IRedeployJobQueue
{
    private readonly Channel<AgentJob> _channel = Channel.CreateBounded<AgentJob>(
        new BoundedChannelOptions(100)
        {
            FullMode     = BoundedChannelFullMode.DropWrite,
            SingleReader = true,
        });

    public bool TryEnqueue(AgentJob job) =>
        _channel.Writer.TryWrite(job);

    public IAsyncEnumerable<AgentJob> ConsumeAsync(CancellationToken ct) =>
        _channel.Reader.ReadAllAsync(ct);
}
