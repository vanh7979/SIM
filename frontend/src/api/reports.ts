import api from './axiosInstance';
import type {
  ContainerReportResponse,
  GpuReportResponse,
  GpuRealtimeResponse,
  GpuAvailabilityResponse,
  GpuDailyReportResponse,
} from '@/types/api.types';

export interface ContainerReportParams {
  serverId?: string;
  range?: string;
  sort?: string;
  top?: number;
  containerName?: string;
}

export interface GpuReportParams {
  serverId: string;
  range?: string;
}

export const reportsApi = {
  getContainerUsage: (params: ContainerReportParams) =>
    api
      .get<ContainerReportResponse>('/reports/container-usage', { params })
      .then((r) => r.data),

  getGpuUsage: (params: GpuReportParams) =>
    api
      .get<GpuReportResponse>('/reports/gpu-usage', { params })
      .then((r) => r.data),

  getGpuRealtime: (serverId: string) =>
    api
      .get<GpuRealtimeResponse>(`/reports/gpu-realtime/${serverId}`)
      .then((r) => r.data),

  getGpuDailyReport: (serverId: string, range: string) =>
    api
      .get<GpuDailyReportResponse>('/reports/gpu-daily', { params: { serverId, range } })
      .then((r) => r.data),

  getGpuAvailability: (serverId: string) =>
    api
      .get<GpuAvailabilityResponse>(`/reports/gpu-availability/${serverId}`)
      .then((r) => r.data),
};
