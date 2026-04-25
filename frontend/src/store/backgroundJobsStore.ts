import { create } from 'zustand';

export interface BackgroundJob {
  jobId: string;
  serverId: string;
  type: 'redeploy';
  label: string;
  startedAt: number;
}

interface State {
  jobs: BackgroundJob[];
  add:    (job: BackgroundJob) => void;
  remove: (jobId: string) => void;
}

export const useBackgroundJobsStore = create<State>((set) => ({
  jobs: [],
  add:    (job)   => set(s => ({ jobs: [...s.jobs.filter(j => j.jobId !== job.jobId), job] })),
  remove: (jobId) => set(s => ({ jobs: s.jobs.filter(j => j.jobId !== jobId) })),
}));
