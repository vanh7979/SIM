import { useState } from 'react';
import { Search, RefreshCw } from 'lucide-react';
import ContainerRow from './ContainerRow';
import type { ContainerDto } from '@/types/api.types';

type Filter = 'all' | 'running' | 'stopped' | 'paused';
type ActionType = 'start' | 'stop' | 'restart' | 'kill';

interface Props {
  serverId: string;
  containers: ContainerDto[];
  isFetching: boolean;
  pendingMap: Record<string, ActionType | null>;
  onRefresh: () => void;
  onAction: (containerId: string, action: ActionType) => void;
  onViewLogs: (container: ContainerDto) => void;
}

const FILTER_MATCH: Record<Filter, string[]> = {
  all: [], running: ['running'], stopped: ['stopped', 'exited'], paused: ['paused'],
};

export default function ContainerTable({ serverId, containers, isFetching, pendingMap, onRefresh, onAction, onViewLogs }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');

  const count = (f: Filter) => f === 'all' ? containers.length
    : containers.filter(c => FILTER_MATCH[f].includes(c.status)).length;

  const visible = containers.filter(c => {
    const matchFilter = filter === 'all' || FILTER_MATCH[filter].includes(c.status);
    const matchSearch = c.name.toLowerCase().includes(search.toLowerCase());
    return matchFilter && matchSearch;
  });

  const tabs: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All' }, { key: 'running', label: 'Running' },
    { key: 'stopped', label: 'Stopped' }, { key: 'paused', label: 'Paused' },
  ];

  return (
    <div className="flex flex-col flex-1 overflow-hidden rounded-xl"
      style={{ border: '1px solid var(--border)', background: 'var(--card)' }}>

      <div className="flex items-center gap-3 px-4 py-3 border-b flex-shrink-0"
        style={{ borderColor: 'var(--border)' }}>
        <div className="filter-tabs">
          {tabs.map(t => (
            <button key={t.key} className={`filter-tab ${filter === t.key ? 'active' : ''}`}
              onClick={() => setFilter(t.key)}>
              {t.label}<span className="tab-count">{count(t.key)}</span>
            </button>
          ))}
        </div>
        <div className="relative">
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground/30" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search containers..."
            className="h-8 w-44 pl-8 pr-3 text-xs font-mono outline-none rounded-lg
              bg-transparent text-foreground/75"
            style={{ border: '1px solid var(--border)' }} />
        </div>
        <button onClick={onRefresh} className="action-btn" title="Refresh" style={{ marginLeft: 'auto' }}>
          <RefreshCw size={12} style={{ animation: isFetching ? 'spin 1s linear infinite' : 'none' }} />
        </button>
      </div>

      <div className="table-header">
        {['Name', 'Status', 'State', 'Actions'].map(h => (
          <span key={h} className="text-xs font-mono uppercase tracking-[0.18em] text-foreground/28">{h}</span>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto">
        {visible.length === 0
          ? <div className="flex items-center justify-center h-24 text-sm font-mono text-foreground/30">No containers found</div>
          : visible.map((c, i) => (
              <ContainerRow key={c.id} container={c} index={i} serverId={serverId}
                pendingAction={pendingMap[c.id] ?? null}
                onAction={action => onAction(c.id, action)}
                onViewLogs={() => onViewLogs(c)} />
            ))}
      </div>
    </div>
  );
}
