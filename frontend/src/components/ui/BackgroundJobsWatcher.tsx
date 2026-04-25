import { useEffect } from 'react';
import { useBackgroundJobsStore, type BackgroundJob } from '@/store/backgroundJobsStore';
import { useContainerJob } from '@/hooks/useContainers';
import { toast } from '@/store/toastStore';

function JobPoller({ job }: { job: BackgroundJob }) {
  const remove = useBackgroundJobsStore(s => s.remove);
  const { data } = useContainerJob(job.jobId, job.serverId);

  useEffect(() => {
    if (!data) return;
    if (data.status === 'done') {
      toast.success(`Redeploy ${job.label} hoàn tất`);
      remove(job.jobId);
    } else if (data.status === 'failed') {
      toast.error(data.error ?? `Redeploy ${job.label} thất bại`);
      remove(job.jobId);
    }
  }, [data?.status]);

  return null;
}

export default function BackgroundJobsWatcher() {
  const jobs = useBackgroundJobsStore(s => s.jobs);
  return <>{jobs.map(j => <JobPoller key={j.jobId} job={j} />)}</>;
}
