import { useState, useMemo } from 'react';
import ContainerStatsBar from './ContainerStatsBar';
import ContainerTable from './ContainerTable';
import ContainerLogDrawer from './ContainerLogDrawer';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { useContainerList, useContainerStatsBatch, useStartContainer, useStopContainer, useRestartContainer, useKillContainer } from '@/hooks/useContainers';
import type { ContainerDto } from '@/types/api.types';
import '@/styles/containers.css';

type ActionType = 'start' | 'stop' | 'restart' | 'kill';

interface Props { serverId: string }

const ACTION_LABEL: Record<ActionType, string> = {
  start:   'Start',
  stop:    'Stop',
  restart: 'Restart',
  kill:    'Kill',
};

const ACTION_MSG: Record<ActionType, (name: string) => React.ReactNode> = {
  start:   (name) => <>Start container <strong className="text-foreground/85">{name}</strong>?</>,
  stop:    (name) => <>Stop container <strong className="text-foreground/85">{name}</strong>? Running processes will be terminated.</>,
  restart: (name) => <>Restart container <strong className="text-foreground/85">{name}</strong>?</>,
  kill:    (name) => <>Kill container <strong className="text-foreground/85">{name}</strong>? This sends SIGKILL immediately and cannot be undone.</>,
};

export default function ContainersTab({ serverId }: Props) {
  const [logTarget, setLogTarget]   = useState<ContainerDto | null>(null);
  const [pendingMap, setPendingMap] = useState<Record<string, ActionType | null>>({});
  const [confirmPending, setConfirmPending] = useState<{ containerId: string; name: string; action: ActionType } | null>(null);

  const { data: containers = [], isFetching, refetch } = useContainerList(serverId);
  const { data: statsData } = useContainerStatsBatch(serverId);

  const merged = useMemo(() => {
    if (!statsData?.length) return containers;
    const statsMap = new Map(statsData.map(s => [s.id, s]));
    return containers.map(c => {
      const s = statsMap.get(c.id);
      return s ? { ...c, cpuPercent: s.cpuPercent, memoryPercent: s.memoryPercent, memoryUsedMb: s.memoryUsedMb, memoryLimitMb: s.memoryLimitMb } : c;
    });
  }, [containers, statsData]);
  const startMut   = useStartContainer();
  const stopMut    = useStopContainer();
  const restartMut = useRestartContainer();
  const killMut    = useKillContainer();

  const doAction = (containerId: string, action: ActionType) => {
    setPendingMap(m => ({ ...m, [containerId]: action }));
    const mutMap = { start: startMut, stop: stopMut, restart: restartMut, kill: killMut };
    mutMap[action].mutate(
      { serverId, containerId },
      { onSettled: () => setPendingMap(m => ({ ...m, [containerId]: null })) }
    );
  };

  const handleAction = (containerId: string, action: ActionType) => {
    const container = merged.find(c => c.id === containerId);
    setConfirmPending({ containerId, name: container?.name ?? containerId, action });
  };

  return (
    <div className="flex flex-col h-full p-6 overflow-hidden bg-background" style={{ position: 'relative' }}>
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        backgroundImage: 'radial-gradient(circle, currentColor 1px, transparent 1px)',
        backgroundSize: '28px 28px', opacity: 0.05, color: 'var(--foreground)',
      }} />

      <div className="relative flex items-center justify-between mb-5 flex-shrink-0">
        <div>
          <h2 className="text-[18px] font-mono font-semibold text-foreground/90">Containers</h2>
          <p className="text-xs font-mono mt-0.5 text-foreground/35">
            {merged.length} containers on this server
          </p>
        </div>
      </div>

      <div className="relative flex-shrink-0"><ContainerStatsBar containers={merged} /></div>

      <div className="relative flex flex-col flex-1 min-h-0">
        <ContainerTable serverId={serverId} containers={merged} isFetching={isFetching} pendingMap={pendingMap}
          onRefresh={refetch} onAction={handleAction} onViewLogs={c => setLogTarget(c)} />
      </div>

      {logTarget && (
        <ContainerLogDrawer serverId={serverId} container={logTarget} onClose={() => setLogTarget(null)} />
      )}

      {confirmPending && (
        <ConfirmModal
          title={`${ACTION_LABEL[confirmPending.action]} Container`}
          message={ACTION_MSG[confirmPending.action](confirmPending.name)}
          confirmLabel={ACTION_LABEL[confirmPending.action]}
          danger={confirmPending.action === 'stop' || confirmPending.action === 'kill'}
          onConfirm={() => {
            doAction(confirmPending.containerId, confirmPending.action);
            setConfirmPending(null);
          }}
          onClose={() => setConfirmPending(null)}
        />
      )}
    </div>
  );
}
