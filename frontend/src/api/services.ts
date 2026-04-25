import api from './axiosInstance';
import type { Service } from '@/types';

export const servicesApi = {
  getByServer: (serverId: string) =>
    api.get<Service[]>('/services', { params: { serverId } }).then((r) => r.data),

  getLogs: (serverId: string, serviceName: string, tail = 50) =>
    api
      .get<string>('/services/logs', {
        params: { serverId, serviceName, tail },
        responseType: 'text',
      })
      .then((r) => r.data),

  start: (serverId: string, serviceName: string) =>
    api.post<{ message: string }>('/services/start', { serverId, serviceName }).then((r) => r.data),

  stop: (serverId: string, serviceName: string) =>
    api.post<{ message: string }>('/services/stop', { serverId, serviceName }).then((r) => r.data),

  restart: (serverId: string, serviceName: string) =>
    api.post<{ message: string }>('/services/restart', { serverId, serviceName }).then((r) => r.data),
};
