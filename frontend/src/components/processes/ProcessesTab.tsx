import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, X, AlertCircle, Search } from 'lucide-react';
import { processesApi } from '@/api/processes';
import type { Process } from '@/types';
import '@/styles/containers.css';

type SortKey = 'cpu' | 'memory' | 'pid';
type SortDir = 'asc' | 'desc';

function cpuColor(v: number) {
  if (v < 30) return '#34d399';
  if (v < 80) return '#fbbf24';
  return '#f87171';
}

const COL = 'text-xs font-mono uppercase tracking-[0.18em]';
const GRID = { display: 'grid', gridTemplateColumns: '72px 110px 88px 88px minmax(0,1fr) 44px' };

interface Props { serverId: string }

/* ── Kill confirmation modal ─────────────────────────────────────────────── */
function KillModal({
  process,
  onConfirm,
  onClose,
  isLoading,
  error,
}: {
  process: Process;
  onConfirm: () => void;
  onClose: () => void;
  isLoading: boolean;
  error: string | null;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div style={{
        background: 'var(--card)', border: '1px solid rgba(239,68,68,0.25)',
        borderRadius: 16, width: '100%', maxWidth: 360, margin: '0 16px',
        overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,0.35)',
      }}>
        <div style={{ height: 2, background: 'linear-gradient(90deg, transparent, rgba(239,68,68,0.6), transparent)' }} />
        <div style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
            <div style={{
              width: 36, height: 36, borderRadius: '50%',
              background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            }}>
              <X size={14} color="#ef4444" />
            </div>
            <div>
              <p className="text-sm font-mono font-semibold" style={{ color: 'color-mix(in srgb, var(--foreground) 85%, transparent)' }}>Kill Process</p>
              <p className="text-xs font-mono" style={{ color: 'color-mix(in srgb, var(--foreground) 40%, transparent)', marginTop: 2 }}>This will send SIGKILL to the process.</p>
            </div>
          </div>

          <p className="text-sm font-mono" style={{ color: 'color-mix(in srgb, var(--foreground) 55%, transparent)', marginBottom: 16 }}>
            Kill <span className="font-semibold" style={{ color: 'color-mix(in srgb, var(--foreground) 85%, transparent)' }}>PID {process.pid}</span>
            {' '}(<span style={{ color: 'color-mix(in srgb, var(--foreground) 65%, transparent)' }}>{process.command.split(' ')[0].split('/').pop()}</span>)?
          </p>

          {error && (
            <div style={{
              display: 'flex', alignItems: 'flex-start', gap: 8,
              padding: '8px 12px', borderRadius: 8,
              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
              marginBottom: 16,
            }}>
              <AlertCircle size={13} color="#ef4444" style={{ marginTop: 1, flexShrink: 0 }} />
              <span className="text-xs font-mono" style={{ color: '#ef4444' }}>{error}</span>
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 rounded-lg text-sm font-mono transition-colors disabled:opacity-40"
              style={{
                color: 'color-mix(in srgb, var(--foreground) 45%, transparent)',
                border: '1px solid var(--border)', background: 'transparent',
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isLoading}
              className="px-4 py-2 rounded-lg text-sm font-mono transition-all disabled:opacity-50 flex items-center gap-1.5"
              style={{
                color: '#ffffff',
                background: 'rgba(239,68,68,0.85)',
                border: '1px solid rgba(239,68,68,0.5)',
                boxShadow: '0 0 12px rgba(239,68,68,0.35)',
              }}
            >
              {isLoading ? <><RefreshCw size={12} className="animate-spin" /> Đang kill...</> : 'Kill'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Tab ─────────────────────────────────────────────────────────────────── */
export default function ProcessesTab({ serverId }: Props) {
  const qc = useQueryClient();
  const [sortKey, setSortKey] = useState<SortKey>('cpu');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [killTarget, setKillTarget] = useState<Process | null>(null);
  const [killError, setKillError]   = useState<string | null>(null);
  const [search, setSearch]         = useState('');

  const { data: processes = [], isFetching, refetch } = useQuery<Process[]>({
    queryKey: ['processes', serverId],
    queryFn: () => processesApi.getByServer(serverId),
    refetchInterval: 5_000,
    enabled: !!serverId,
  });

  const { mutate: doKill, isPending: isKilling } = useMutation({
    mutationFn: ({ pid }: { pid: number }) => processesApi.kill(serverId, pid),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['processes', serverId] });
      setKillTarget(null);
      setKillError(null);
    },
    onError: (err: unknown) => {
      setKillError((err as { message?: string })?.message ?? 'Failed to kill process.');
    },
  });

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  };

  const sorted = [...processes]
    .sort((a, b) => {
      const diff = (a[sortKey] as number) - (b[sortKey] as number);
      return sortDir === 'asc' ? diff : -diff;
    })
    .filter((p) => {
      const q = search.trim().toLowerCase();
      return !q || p.command.toLowerCase().includes(q) || p.user.toLowerCase().includes(q);
    });

  const SortCol = ({ k, label }: { k: SortKey; label: string }) => (
    <span
      className={`${COL} cursor-pointer select-none`}
      style={{ color: sortKey === k ? 'var(--ws-accent, #00b894)' : 'color-mix(in srgb, var(--foreground) 28%, transparent)' }}
      onClick={() => handleSort(k)}
    >
      {label}{sortKey === k ? (sortDir === 'asc' ? ' ↑' : ' ↓') : ''}
    </span>
  );

  return (
    <div className="flex flex-col h-full p-6 overflow-hidden bg-background" style={{ position: 'relative' }}>
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        backgroundImage: 'radial-gradient(circle, currentColor 1px, transparent 1px)',
        backgroundSize: '28px 28px', opacity: 0.05, color: 'var(--foreground)',
      }} />

      <div className="relative flex items-center justify-between mb-5 flex-shrink-0 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-[18px] font-mono font-semibold text-foreground/90">Processes</h2>
          <span className="status-badge" style={{ background: 'rgba(0,184,148,0.1)', borderColor: 'rgba(0,184,148,0.25)', color: 'var(--ws-accent, #00b894)' }}>
            {processes.length}
          </span>
        </div>

        {/* Search input */}
        <div className="relative flex items-center flex-1 min-w-[150px] max-w-xs">
          <Search size={12} className="absolute left-2.5 pointer-events-none text-foreground/30" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search commands..."
            className="w-full pl-7 pr-3 py-1.5 rounded-lg text-xs font-mono
              bg-transparent border outline-none transition-colors text-foreground/75"
            style={{ borderColor: 'var(--border)' }}
          />
        </div>

        <button className="action-btn" onClick={() => refetch()} title="Refresh">
          <RefreshCw size={12} style={{ animation: isFetching ? 'spin 1s linear infinite' : 'none' }} />
        </button>
      </div>

      <div className="relative flex flex-col flex-1 min-h-0 rounded-xl overflow-hidden"
        style={{ border: '1px solid var(--border)', background: 'var(--card)' }}>

        {/* Header row */}
        <div style={{
          ...GRID, padding: '0 16px', height: 36, alignItems: 'center',
          borderBottom: '1px solid var(--border)',
          background: 'color-mix(in srgb, var(--foreground) 2%, transparent)',
        }}>
          <SortCol k="pid"    label="PID" />
          <span className={COL} style={{ color: 'color-mix(in srgb, var(--foreground) 28%, transparent)' }}>User</span>
          <SortCol k="cpu"    label="CPU %" />
          <SortCol k="memory" label="RAM MB" />
          <span className={COL} style={{ color: 'color-mix(in srgb, var(--foreground) 28%, transparent)' }}>Command</span>
          <span />
        </div>

        {/* Rows */}
        <div className="flex-1 overflow-y-auto">
          {sorted.length === 0
            ? <div className="flex items-center justify-center h-24 text-sm font-mono text-foreground/30">
                {search ? `No results for "${search}"` : 'No processes found'}
              </div>
            : sorted.map((p, i) => (
                <div
                  key={`${p.pid}-${i}`}
                  style={{
                    ...GRID, padding: '0 16px', height: 36, alignItems: 'center',
                    borderBottom: '1px solid color-mix(in srgb, var(--foreground) 5%, transparent)',
                    transition: 'background 0.12s',
                  }}
                  onMouseOver={e => (e.currentTarget as HTMLElement).style.background = 'color-mix(in srgb, var(--foreground) 3%, transparent)'}
                  onMouseOut={e  => (e.currentTarget as HTMLElement).style.background = 'transparent'}
                >
                  <span className="text-sm font-mono text-foreground/45">{p.pid}</span>
                  <span className="text-sm font-mono truncate text-foreground/55">{p.user}</span>
                  <span className="text-sm font-mono font-semibold" style={{ color: cpuColor(p.cpu) }}>{p.cpu.toFixed(1)}%</span>
                  <span className="text-sm font-mono text-foreground/60">{p.memory.toFixed(0)}</span>
                  <span className="text-sm font-mono truncate text-foreground/75" title={p.command}>{p.command}</span>
                  <button
                    type="button"
                    title={`Kill PID ${p.pid}`}
                    onClick={() => { setKillTarget(p); setKillError(null); }}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      width: 26, height: 26, borderRadius: 6, flexShrink: 0,
                      border: '1px solid rgba(239,68,68,0.35)',
                      background: 'rgba(239,68,68,0.08)',
                      color: '#ef4444', cursor: 'pointer', transition: 'all 0.12s',
                    }}
                    onMouseOver={e => {
                      const el = e.currentTarget;
                      el.style.color = '#ffffff';
                      el.style.background = 'rgba(239,68,68,0.75)';
                      el.style.borderColor = 'rgba(239,68,68,0.6)';
                      el.style.boxShadow = '0 0 8px rgba(239,68,68,0.4)';
                    }}
                    onMouseOut={e => {
                      const el = e.currentTarget;
                      el.style.color = '#ef4444';
                      el.style.background = 'rgba(239,68,68,0.08)';
                      el.style.borderColor = 'rgba(239,68,68,0.35)';
                      el.style.boxShadow = 'none';
                    }}
                  >
                    <X size={11} />
                  </button>
                </div>
              ))
          }
        </div>
      </div>

      {killTarget && (
        <KillModal
          process={killTarget}
          onConfirm={() => doKill({ pid: killTarget.pid })}
          onClose={() => { setKillTarget(null); setKillError(null); }}
          isLoading={isKilling}
          error={killError}
        />
      )}
    </div>
  );
}
