using System.Collections.Concurrent;
using SIM.Application.Interfaces;
using SIM.Application.Models;

namespace SIM.API.BackgroundJobs;

public sealed class JobStore : IJobStore
{
    private readonly ConcurrentDictionary<Guid, JobResult> _store = new();

    public void Set(Guid jobId, JobResult result) =>
        _store[jobId] = result;

    public JobResult? Get(Guid jobId) =>
        _store.TryGetValue(jobId, out var result) ? result : null;
}
