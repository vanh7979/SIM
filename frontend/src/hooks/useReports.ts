import { useQuery } from '@tanstack/react-query';
import { reportsApi, type ContainerReportParams } from '@/api/reports';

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
