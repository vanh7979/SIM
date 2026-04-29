import api from './axiosInstance';
import type { ContainerReportResponse } from '@/types/api.types';

export interface ContainerReportParams {
  serverId?: string;
  range?: string;
  sort?: string;
  top?: number;
  containerName?: string;
}

export const reportsApi = {
  getContainerUsage: (params: ContainerReportParams) =>
    api
      .get<ContainerReportResponse>('/reports/container-usage', { params })
      .then((r) => r.data),
};
