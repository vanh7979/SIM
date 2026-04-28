import api from './axiosInstance';
import type { ContainerDto, ContainerInspect, ContainerStats, RedeployJobAccepted, JobResponse } from '@/types/api.types';

export const containersApi = {
  getByServer: (serverId: string) =>
    api.get<ContainerDto[]>('/containers', { params: { serverId } }).then((r) => r.data),

  getLogs: (serverId: string, containerId: string, tail = 50) =>
    api
      .get<string>('/containers/logs', {
        params: { serverId, containerId, tail },
        responseType: 'text',
      })
      .then((r) => r.data),

  start: (serverId: string, containerId: string) =>
    api.post<{ message: string }>('/containers/start', { serverId, containerId }).then((r) => r.data),

  stop: (serverId: string, containerId: string) =>
    api.post<{ message: string }>('/containers/stop', { serverId, containerId }).then((r) => r.data),

  restart: (serverId: string, containerId: string) =>
    api.post<{ message: string }>('/containers/restart', { serverId, containerId }).then((r) => r.data),

  kill: (serverId: string, containerId: string) =>
    api.post<{ message: string }>('/containers/kill', { serverId, containerId }).then((r) => r.data),

  inspect: (serverId: string, containerId: string) =>
    api.get<ContainerInspect>('/docker/containers/inspect', { params: { serverId, containerId } }).then((r) => r.data),

  stats: (serverId: string, containerId: string) =>
    api.get<ContainerStats>('/docker/containers/stats', { params: { serverId, containerId } }).then((r) => r.data),

  redeploy: (serverId: string, containerName: string, imageName: string) =>
    api.post<RedeployJobAccepted>('/docker/containers/redeploy', { serverId, containerName, imageName }).then((r) => r.data),

  getJob: (jobId: string) =>
    api.get<JobResponse>(`/docker/jobs/${jobId}`).then((r) => r.data),

  delete: (serverId: string, containerId: string, force: boolean) =>
    api
      .delete<{ message: string }>(`/docker/containers/${containerId}`, { params: { serverId, force } })
      .then((r) => r.data),
};
