import { useState, useMemo } from 'react';
import { Search, RefreshCw, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import ContainerRow from './ContainerRow';
import type { ContainerDto } from '@/types/api.types';

type Filter = 'all' | 'running' | 'stopped' | 'paused';
type ActionType = 'start' | 'stop' | 'restart' | 'kill';
type SortKey = 'name' | 'cpu' | 'memory';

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
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortAsc, setSortAsc] = useState(true);

  const count = (f: Filter) => f === 'all' ? containers.length
    : containers.filter(c => FILTER_MATCH[f].includes(c.status)).length;

  const visible = useMemo(() => {
    let result = containers.filter(c => {
      const matchFilter = filter === 'all' || FILTER_MATCH[filter].includes(c.status);
      const matchSearch = c.name.toLowerCase().includes(search.toLowerCase());
      return matchFilter && matchSearch;
    });

    result.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else if (sortKey === 'cpu') {
        cmp = (a.cpuPercent ?? 0) - (b.cpuPercent ?? 0);
      } else if (sortKey === 'memory') {
        cmp = (a.memoryPercent ?? 0) - (b.memoryPercent ?? 0);
      }
      return sortAsc ? cmp : -cmp;
    });

    return result;
  }, [containers, filter, search, sortKey, sortAsc]);

  const tabs: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All' }, { key: 'running', label: 'Running' },
    { key: 'stopped', label: 'Stopped' }, { key: 'paused', label: 'Paused' },
  ];

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const SortHeader = ({ label, sortKeyName, className = '' }: { label: string; sortKeyName: SortKey; className?: string }) => {
    const isActive = sortKey === sortKeyName;
    const Icon = isActive ? (sortAsc ? ArrowUp : ArrowDown) : ArrowUpDown;
    return (
      <button
        type="button"
        onClick={() => handleSort(sortKeyName)}
        className={`flex items-center gap-1 cursor-pointer hover:text-foreground/60 transition-colors ${className}`}
      >
        {label}
        <Icon size={10} style={{ opacity: isActive ? 0.8 : 0.3 }} />
      </button>
    );
  };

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

      <div className="container-table-wrap flex-1 overflow-y-auto">
        <div className="table-header">
          <span>Name</span>
          <span>Status</span>
          <SortHeader label="CPU" sortKeyName="cpu" />
          <SortHeader label="Memory" sortKeyName="memory" />
          <span style={{ textAlign: 'center' }}>Actions</span>
        </div>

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
