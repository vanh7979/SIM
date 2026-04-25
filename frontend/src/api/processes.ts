import api from './axiosInstance';
import type { Process } from '@/types';

export interface KillProcessRequest {
  serverId: string;
  pid: number;
}

export const processesApi = {
  getByServer: (serverId: string) =>
    api.get<Process[]>('/processes', { params: { serverId } }).then((r) => r.data),

  kill: (serverId: string, pid: number) =>
    api.post<{ message: string }>('/processes/kill', { serverId, pid } satisfies KillProcessRequest).then((r) => r.data),
};
