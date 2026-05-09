import api from './axiosInstance';
import type {
  ContainerReportResponse,
  GpuReportResponse,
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

  getGpuDailyReport: (serverId: string, range: string) =>
    api
      .get<GpuDailyReportResponse>('/reports/gpu-daily', { params: { serverId, range } })
      .then((r) => r.data),

  getGpuAvailability: (serverId: string) =>
    api
      .get<GpuAvailabilityResponse>(`/reports/gpu-availability/${serverId}`)
      .then((r) => r.data),

  getGpuPrometheus: (serverId: string) =>
    api
      .get<GpuPrometheusResponse>(`/metrics/gpu/${serverId}`)
      .then((r) => r.data),

  getGpuPrometheusRange: (serverId: string, range: string) =>
    api
      .get<GpuPrometheusRangeResponse>(`/metrics/gpu/${serverId}/range`, { params: { range } })
      .then((r) => r.data),

  getContainerPrometheusRange: (serverId: string, containerName: string, range: string) =>
    api
      .get<ContainerPrometheusRangeResponse>(`/metrics/container/${serverId}/range`, {
        params: { containerName, range },
      })
      .then((r) => r.data),
};

export interface GpuContainerRealtimePrometheusDto {
  containerName: string;
  gpuMemoryUsedMb: number;
}

export interface GpuPrometheusResponse {
  gpuCards: GpuCardPrometheusDto[];
  containerUsage: GpuContainerRealtimePrometheusDto[];
  hasGpu: boolean;
}

export interface GpuTimeSeriesPointDto {
  timestamp: number;
  value: number;
}

export interface GpuCardRangeDto {
  gpuIndex: number;
  gpuName: string;
  utilization: GpuTimeSeriesPointDto[];
  memoryUsedMb: GpuTimeSeriesPointDto[];
  temperatureCelsius: GpuTimeSeriesPointDto[];
  powerDrawWatts: GpuTimeSeriesPointDto[];
}

export interface GpuContainerRangeDto {
  containerName: string;
  memoryUsedMb: GpuTimeSeriesPointDto[];
}

export interface GpuPrometheusRangeResponse {
  gpuCards: GpuCardRangeDto[];
  containerUsage: GpuContainerRangeDto[];
  hasGpu: boolean;
}

export interface GpuCardPrometheusDto {
  gpuIndex: number;
  gpuName: string;
  utilizationPercent: number;
  memoryTotalMb: number;
  memoryUsedMb: number;
  temperatureCelsius: number;
  powerDrawWatts: number;
  powerLimitWatts: number;
  fanSpeedPercent: number;
}

export interface ContainerPrometheusRangeResponse {
  cpuPercent:    GpuTimeSeriesPointDto[];
  memoryPercent: GpuTimeSeriesPointDto[];
  memoryUsedMb:  GpuTimeSeriesPointDto[];
  hasData:       boolean;
}
