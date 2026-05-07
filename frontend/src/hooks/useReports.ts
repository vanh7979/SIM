import { useQuery } from '@tanstack/react-query';
import { reportsApi, type ContainerReportParams, type GpuReportParams } from '@/api/reports';

const REPORT_KEY = 'container-report';

export function useContainerReport(params: ContainerReportParams, enabled = true) {
  return useQuery({
    queryKey: [REPORT_KEY, params],
    queryFn: () => reportsApi.getContainerUsage(params),
    enabled,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });
}

export function useGpuReport(params: GpuReportParams, enabled = true) {
  return useQuery({
    queryKey: ['gpu-report', params],
    queryFn: () => reportsApi.getGpuUsage(params),
    enabled,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });
}

export function useGpuPrometheus(serverId: string, enabled = true) {
  return useQuery({
    queryKey: ['gpu-prometheus', serverId],
    queryFn: () => reportsApi.getGpuPrometheus(serverId),
    enabled: enabled && !!serverId,
    staleTime: 15_000,
    refetchInterval: 15_000,
  });
}

export function useGpuPrometheusRange(serverId: string, range: string, enabled = true) {
  return useQuery({
    queryKey: ['gpu-prometheus-range', serverId, range],
    queryFn: () => reportsApi.getGpuPrometheusRange(serverId, range),
    enabled: enabled && !!serverId,
    staleTime: 15_000,
    refetchInterval: 15_000,
  });
}

export function useGpuDailyReport(serverId: string, range: string, enabled = true) {
  return useQuery({
    queryKey: ['gpu-daily', serverId, range],
    queryFn: () => reportsApi.getGpuDailyReport(serverId, range),
    enabled: enabled && !!serverId,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });
}

export function useGpuAvailability(serverId: string) {
  return useQuery({
    queryKey: ['gpu-availability', serverId],
    queryFn: () => reportsApi.getGpuAvailability(serverId),
    enabled: !!serverId,
    staleTime: 5 * 60_000,
  });
}
