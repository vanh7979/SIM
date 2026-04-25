import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { serversApi } from '@/api/servers';
import { containersApi } from '@/api/containers';
import { servicesApi } from '@/api/services';

// ─── Query Keys ──────────────────────────────────────────────────────────────

export const serverKeys = {
  all: ['servers'] as const,
  status: ['servers', 'status'] as const,
  detail: (id: string) => ['servers', id] as const,
  containers: (id: string) => ['servers', id, 'containers'] as const,
  services: (id: string) => ['servers', id, 'services'] as const,
};

// ─── Queries ─────────────────────────────────────────────────────────────────

export function useServersStatus() {
  return useQuery({
    queryKey: serverKeys.status,
    queryFn: serversApi.getStatus,
    refetchInterval: 30_000,
  });
}

export function useServerDetail(serverId: string) {
  return useQuery({
    queryKey: serverKeys.detail(serverId),
    queryFn: async () => {
      const list = await serversApi.getStatus();
      return list.find((s) => s.id === serverId) ?? null;
    },
    enabled: !!serverId,
    refetchInterval: 30_000,
  });
}

/**
 * Fetches the full ServerDto (includes internalIp, agentPort, etc.)
 * from /servers/:id.  Used when the metrics endpoint is insufficient.
 */
export function useServerById(serverId: string) {
  return useQuery({
    queryKey: ['servers', 'dto', serverId] as const,
    queryFn: () => serversApi.getById(serverId),
    enabled: !!serverId,
    staleTime: 5 * 60 * 1000, // internalIp is static — cache for 5 min
  });
}


export function useContainers(serverId: string) {
  return useQuery({
    queryKey: serverKeys.containers(serverId),
    queryFn: () => containersApi.getByServer(serverId),
    enabled: !!serverId,
  });
}

export function useServices(serverId: string) {
  return useQuery({
    queryKey: serverKeys.services(serverId),
    queryFn: () => servicesApi.getByServer(serverId),
    enabled: !!serverId,
  });
}

// ─── Mutations ───────────────────────────────────────────────────────────────

type ContainerAction = 'start' | 'stop' | 'restart';

export function useContainerAction(serverId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ containerId, action }: { containerId: string; action: ContainerAction }) =>
      containersApi[action](serverId, containerId),
    onSuccess: () => qc.invalidateQueries({ queryKey: serverKeys.containers(serverId) }),
  });
}

type ServiceAction = 'start' | 'stop' | 'restart';

export function useServiceAction(serverId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ serviceName, action }: { serviceName: string; action: ServiceAction }) =>
      servicesApi[action](serverId, serviceName),
    onSuccess: () => qc.invalidateQueries({ queryKey: serverKeys.services(serverId) }),
  });
}
