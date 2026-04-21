using SIM.Application.Models;

namespace SIM.Application.Interfaces;

public interface IJobStore
{
    void     Set(Guid jobId, JobResult result);
    JobResult? Get(Guid jobId);
}
