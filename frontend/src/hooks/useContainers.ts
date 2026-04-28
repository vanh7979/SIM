import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from '@/api/axiosInstance';
import { toast } from '@/store/toastStore';
import type { ContainerDto, ApiMessageResponse, ContainerActionParams, ContainerLogsParams, ContainerInspect, ContainerStats, RedeployJobAccepted, JobResponse } from '@/types/api.types';

const CONTAINERS_KEY = (serverId: string) => ['containers', serverId];
const CONTAINERS_STATS_KEY = (serverId: string) => ['containers-stats', serverId];

export function useContainerList(serverId: string) {
  return useQuery({
    queryKey: CONTAINERS_KEY(serverId),
    queryFn: () =>
      axiosInstance.get<ContainerDto[]>('/containers', { params: { serverId } }).then(r => r.data),
    refetchInterval: 10_000,
    enabled: !!serverId,
  });
}

export function useContainerStatsBatch(serverId: string) {
  return useQuery({
    queryKey: CONTAINERS_STATS_KEY(serverId),
    queryFn: () =>
      axiosInstance.get<ContainerDto[]>('/containers/stats/batch', { params: { serverId } }).then(r => r.data),
    refetchInterval: 15_000,
    enabled: !!serverId,
  });
}

export function useContainerLogs(params: ContainerLogsParams, enabled: boolean) {
  const { serverId, containerId, tail = 50 } = params;
  return useQuery({
    queryKey: ['container-logs', serverId, containerId, tail],
    queryFn: () =>
      axiosInstance
        .get<string>('/containers/logs', {
          params: { serverId, containerId, tail },
          responseType: 'text',
        })
        .then(r => r.data),
    refetchInterval: enabled ? 5_000 : false,
    enabled: enabled && !!serverId && !!containerId,
  });
}

export function useContainerInspect(serverId: string, containerId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['container-inspect', serverId, containerId],
    queryFn: () =>
      axiosInstance
        .get<ContainerInspect>('/docker/containers/inspect', { params: { serverId, containerId } })
        .then(r => r.data),
    enabled: enabled && !!serverId && !!containerId,
    staleTime: 30_000,
  });
}

export function useContainerStats(serverId: string, containerId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['container-stats', serverId, containerId],
    queryFn: () =>
      axiosInstance
        .get<ContainerStats>('/docker/containers/stats', { params: { serverId, containerId } })
        .then(r => r.data),
    enabled: enabled && !!serverId && !!containerId,
    staleTime: 0,
  });
}

function useContainerAction(action: 'start' | 'stop' | 'restart' | 'kill') {
  const qc = useQueryClient();
  const optimisticStatus: Record<string, ContainerDto['status']> = {
    start: 'running', stop: 'exited', restart: 'running', kill: 'exited',
  };

  return useMutation({
    mutationFn: ({ serverId, containerId }: ContainerActionParams) =>
      axiosInstance
        .post<ApiMessageResponse>(`/containers/${action}`, { serverId, containerId })
        .then(r => r.data),

    onMutate: async ({ serverId, containerId }) => {
      await qc.cancelQueries({ queryKey: CONTAINERS_KEY(serverId) });
      const prev = qc.getQueryData<ContainerDto[]>(CONTAINERS_KEY(serverId));
      qc.setQueryData<ContainerDto[]>(CONTAINERS_KEY(serverId), old =>
        old?.map(c => c.id === containerId ? { ...c, status: optimisticStatus[action] } : c)
      );
      return { prev, serverId };
    },

    onError: (err: any, vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(CONTAINERS_KEY(ctx.serverId), ctx.prev);
      if (action === 'restart' && (!err?.response || err?.response?.status >= 500)) {
        toast.info(`Container is restarting…`);
        const poll = setInterval(async () => {
          try {
            const list = await axiosInstance
              .get<ContainerDto[]>('/containers', { params: { serverId: vars.serverId } })
              .then(r => r.data);
            const target = list.find(ct => ct.id === vars.containerId);
            if (target?.status === 'running') {
              clearInterval(poll);
              toast.success(`Container restart successful`);
              qc.invalidateQueries({ queryKey: CONTAINERS_KEY(vars.serverId) });
            }
          } catch { /* agent still restarting */ }
        }, 3000);
        setTimeout(() => clearInterval(poll), 30000);
      } else {
        toast.error(`Container ${action} failed`);
      }
    },

    onSuccess: () => {
      toast.success(`Container ${action} successful`);
    },

    onSettled: (_data, _err, { serverId }) => {
      qc.invalidateQueries({ queryKey: CONTAINERS_KEY(serverId) });
    },
  });
}

export const useStartContainer   = () => useContainerAction('start');
export const useStopContainer    = () => useContainerAction('stop');
export const useRestartContainer = () => useContainerAction('restart');
export const useKillContainer    = () => useContainerAction('kill');

export function useRedeployContainer() {
  return useMutation({
    mutationFn: ({ serverId, containerName, imageName }: { serverId: string; containerName: string; imageName: string }) =>
      axiosInstance
        .post<RedeployJobAccepted>('/docker/containers/redeploy', { serverId, containerName, imageName })
        .then(r => r.data),
  });
}

export function useContainerJob(jobId: string | null, serverId: string) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ['container-job', jobId],
    queryFn: () =>
      axiosInstance.get<JobResponse>(`/docker/jobs/${jobId}`).then(r => r.data),
    enabled: !!jobId,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === 'done' || status === 'failed') {
        if (status === 'done') qc.invalidateQueries({ queryKey: CONTAINERS_KEY(serverId) });
        return false;
      }
      return 2_000;
    },
    retry: (failureCount, error: any) => {
      if (error?.response?.status === 404) return false;
      return failureCount < 2;
    },
  });
}

export function useDeleteContainer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ serverId, containerId, force }: { serverId: string; containerId: string; force: boolean }) =>
      axiosInstance
        .delete<{ message: string }>(`/docker/containers/${containerId}`, { params: { serverId, force } })
        .then(r => r.data),
    onSettled: (_data, _err, { serverId }) => {
      qc.invalidateQueries({ queryKey: CONTAINERS_KEY(serverId) });
    },
  });
}
