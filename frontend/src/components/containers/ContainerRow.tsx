import { useState, useRef, useEffect } from 'react';
import {
  Play, Square, RotateCcw, FileText, Loader2,
  Info, BarChart2, RefreshCw, Trash2, X, Copy, CheckCircle2,
} from 'lucide-react';
import {
  useContainerInspect, useContainerStats,
  useRedeployContainer, useDeleteContainer,
} from '@/hooks/useContainers';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { toast } from '@/store/toastStore';
import { useBackgroundJobsStore } from '@/store/backgroundJobsStore';
import type { ContainerDto } from '@/types/api.types';

type ActionType = 'start' | 'stop' | 'restart' | 'kill';

interface Props {
  serverId: string;
  container: ContainerDto;
  pendingAction: ActionType | null;
  onAction: (action: ActionType) => void;
  onViewLogs: () => void;
  index: number;
}

const STATUS_CFG: Record<string, { bg: string; border: string; text: string; dot: string; pulse: boolean }> = {
  running:    { bg: 'rgba(52,211,153,0.1)',  border: 'rgba(52,211,153,0.2)',  text: '#34d399', dot: '#34d399', pulse: true  },
  exited:     { bg: 'rgba(248,113,113,0.1)', border: 'rgba(248,113,113,0.2)', text: '#f87171', dot: '#f87171', pulse: false },
  stopped:    { bg: 'rgba(248,113,113,0.1)', border: 'rgba(248,113,113,0.2)', text: '#f87171', dot: '#f87171', pulse: false },
  paused:     { bg: 'rgba(251,191,36,0.1)',  border: 'rgba(251,191,36,0.2)',  text: '#fbbf24', dot: '#fbbf24', pulse: false },
  created:    { bg: 'rgba(56,189,248,0.1)',  border: 'rgba(56,189,248,0.2)',  text: '#38bdf8', dot: '#38bdf8', pulse: false },
  restarting: { bg: 'rgba(167,139,250,0.1)', border: 'rgba(167,139,250,0.2)', text: '#a78bfa', dot: '#a78bfa', pulse: true  },
};

const THRESHOLDS = { cpuWarning: 40, cpuCritical: 70, memWarning: 60, memCritical: 80 };

function getResourceState(value: number | undefined | null, warning: number, critical: number) {
  if (value == null) return { color: 'color-mix(in srgb, var(--foreground) 30%, transparent)', bg: 'transparent', border: 'var(--border)' };
  if (value >= critical) return { color: '#f87171', bg: 'rgba(248,113,113,0.1)', border: 'rgba(248,113,113,0.2)' };
  if (value >= warning) return { color: '#fbbf24', bg: 'rgba(251,191,36,0.1)', border: 'rgba(251,191,36,0.2)' };
  return { color: '#34d399', bg: 'rgba(52,211,153,0.1)', border: 'rgba(52,211,153,0.2)' };
}

function formatMemory(mb: number | null | undefined): string {
  if (mb == null) return '—';
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb.toFixed(0)} MB`;
}

function fmt(dt: string) {
  if (!dt || dt.startsWith('0001')) return '—';
  return new Date(dt).toLocaleString();
}

export default function ContainerRow({ serverId, container, pendingAction, onAction, onViewLogs, index }: Props) {
  const cfg       = STATUS_CFG[container.status] ?? STATUS_CFG.exited;
  const isRunning  = container.status === 'running';
  const isRestarting = container.status === 'restarting';
  const isBusy    = pendingAction !== null;

  /* ── Redeploy dialog ── */
  const [redeployOpen,  setRedeployOpen]  = useState(false);
  const [imageInput,    setImageInput]    = useState('');
  const redeployMut = useRedeployContainer();
  const addJob      = useBackgroundJobsStore(s => s.add);
  const activeJobs  = useBackgroundJobsStore(s => s.jobs);

  /* ── Inspect sheet ── */
  const [inspectOpen, setInspectOpen]   = useState(false);
  const [envCopied,   setEnvCopied]     = useState(false);
  const { data: inspect, isFetching: inspectLoading } = useContainerInspect(serverId, container.id, inspectOpen || redeployOpen);

  /* ── Stats popover ── */
  const [statsOpen,  setStatsOpen]   = useState(false);
  const statsRef                     = useRef<HTMLButtonElement>(null);
  const [statsRect,  setStatsRect]   = useState<DOMRect | null>(null);
  const { data: stats, isFetching: statsLoading, refetch: refetchStats } =
    useContainerStats(serverId, container.id, statsOpen);

  /* ── Remove confirm ── */
  const [removeOpen,      setRemoveOpen]      = useState(false);
  const [forceRemoveOpen, setForceRemoveOpen] = useState(false);
  const deleteMut = useDeleteContainer();

  useEffect(() => {
    if (redeployOpen && inspect?.image) {
      setImageInput(prev => prev || inspect.image);
    }
  }, [redeployOpen, inspect?.image]);

  /* ── Handlers ── */
  const handleStatsClick = () => {
    setStatsRect(statsRef.current?.getBoundingClientRect() ?? null);
    setStatsOpen(true);
  };

  const handleRedeploy = () => {
    redeployMut.mutate(
      { serverId, containerName: container.name, imageName: imageInput },
      {
        onSuccess: (res) => {
          addJob({ jobId: res.jobId, serverId, type: 'redeploy', label: container.name, startedAt: Date.now() });
          toast.info(`Đang redeploy ${container.name}…`);
          setRedeployOpen(false);
        },
        onError: (err: any) => {
          const status = err?.response?.status;
          if (status === 400) {
            toast.error('Hàng đợi redeploy đầy, vui lòng thử lại sau');
          } else {
            toast.error(err?.response?.data?.message ?? err?.message ?? 'Redeploy thất bại');
          }
        },
      }
    );
  };

  const isRedeploying = activeJobs.some(j => j.serverId === serverId && j.label === container.name);

  const handleRemove = (force: boolean) => {
    deleteMut.mutate(
      { serverId, containerId: container.id, force },
      {
        onSuccess: () => {
          toast.success(`Container ${container.name} removed`);
          setRemoveOpen(false);
          setForceRemoveOpen(false);
        },
        onError: (err: any) => {
          if (err?.statusCode === 409 && !force) {
            setRemoveOpen(false);
            setForceRemoveOpen(true);
          } else {
            toast.error(err?.message ?? 'Remove failed');
          }
        },
      }
    );
  };

  const handleCopyEnv = async () => {
    if (!inspect?.env) return;
    await navigator.clipboard.writeText(inspect.env.join('\n'));
    setEnvCopied(true);
    setTimeout(() => setEnvCopied(false), 2000);
  };

  /* ── Base action button ── */
  const ActionBtn = ({ action, icon, title }: { action: ActionType; icon: React.ReactNode; title: string }) => {
    const isThisLoading = pendingAction === action;
    const isDisabled    = isBusy
      || (action === 'start'   && isRunning)
      || (action === 'stop'    && !isRunning && !isRestarting)
      || (action === 'restart' && !isRunning && !isRestarting)
      || (action === 'kill'    && isBusy);  // kill always available except when busy

    return (
      <button type="button" className={`action-btn ${action === 'stop' || action === 'kill' ? 'danger' : ''}`}
        disabled={isDisabled} title={title} onClick={() => onAction(action)}>
        {isThisLoading
          ? <Loader2 size={11} style={{ animation: 'spin 1s linear infinite' }} />
          : icon}
      </button>
    );
  };

  return (
    <>
      <div className={`container-row ${isBusy ? 'disabled' : ''} ${isRedeploying ? 'redeploying' : ''}`} style={{ animationDelay: `${index * 40}ms` }}>

        {/* Name */}
        <div className="flex items-center gap-2 min-w-0 pr-3">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
            className="flex-shrink-0 text-foreground/40">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
          </svg>
          <span className="text-sm font-mono truncate text-foreground/85">{container.name}</span>
        </div>

        {/* Status */}
        <div className="flex items-center">
          {isRedeploying ? (
            <div className="status-badge status-badge--redeploying">
              <Loader2 size={9} style={{ animation: 'spin 1s linear infinite', flexShrink: 0 }} />
              redeploying
            </div>
          ) : (
            <div className="status-badge" style={{ background: cfg.bg, borderColor: cfg.border, color: cfg.text }}>
              <span className={`status-dot ${cfg.pulse ? 'pulse' : ''}`} style={{ background: cfg.dot }} />
              {container.status}
            </div>
          )}
        </div>

        {/* CPU */}
        <div className="flex items-center">
          {(() => {
            const cpuState = getResourceState(container.cpuPercent, THRESHOLDS.cpuWarning, THRESHOLDS.cpuCritical);
            return (
              <span
                className="resource-badge"
                style={{ color: cpuState.color, background: cpuState.bg, borderColor: cpuState.border }}
                title={`CPU: ${container.cpuPercent?.toFixed(1) ?? '—'}%`}
              >
                {container.cpuPercent != null ? `${container.cpuPercent.toFixed(1)}%` : '—'}
              </span>
            );
          })()}
        </div>

        {/* Memory */}
        <div className="flex items-center">
          {(() => {
            const memState = getResourceState(container.memoryPercent, THRESHOLDS.memWarning, THRESHOLDS.memCritical);
            return (
              <span
                className="resource-badge"
                style={{ color: memState.color, background: memState.bg, borderColor: memState.border }}
                title={`Memory: ${formatMemory(container.memoryUsedMb)} / ${formatMemory(container.memoryLimitMb)}`}
              >
                {formatMemory(container.memoryUsedMb)}
              </span>
            );
          })()}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1">
          <ActionBtn action="start"   title="Start"   icon={<Play      size={11} />} />
          <ActionBtn action="stop"    title="Stop"    icon={<Square    size={11} />} />
          <ActionBtn action="restart" title="Restart" icon={<RotateCcw size={11} />} />
          <ActionBtn action="kill"    title="Kill"    icon={<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>} />

          <div style={{ width: 1, height: 16, background: 'var(--border)', margin: '0 2px', flexShrink: 0 }} />

          {/* Logs */}
          <button type="button" className="action-btn" title="View Logs" onClick={onViewLogs}>
            <FileText size={11} />
          </button>

          {/* Inspect */}
          <button type="button" className={`action-btn ${inspectOpen ? 'active' : ''}`} title="Inspect"
            onClick={() => setInspectOpen(true)}>
            <Info size={11} />
          </button>

          {/* Stats */}
          <button type="button" ref={statsRef} className={`action-btn ${statsOpen ? 'active' : ''}`}
            title="Stats" onClick={handleStatsClick}>
            <BarChart2 size={11} />
          </button>

          {/* Redeploy */}
          <button type="button"
            className={`action-btn ${isRedeploying ? 'active' : ''}`}
            title={isRedeploying ? 'Đang redeploy…' : 'Redeploy'}
            disabled={isRedeploying}
            onClick={() => { setImageInput(container.image ?? ''); setRedeployOpen(true); }}>
            {isRedeploying
              ? <Loader2 size={11} style={{ animation: 'spin 1s linear infinite' }} />
              : <RefreshCw size={11} />}
          </button>

          {/* Remove */}
          <button type="button" className="action-btn danger" title="Remove"
            onClick={() => setRemoveOpen(true)}>
            <Trash2 size={11} />
          </button>
        </div>
      </div>

      {/* ── Inspect Sheet ────────────────────────────────── */}
      {inspectOpen && (
        <>
          <div className="drawer-overlay" onClick={() => setInspectOpen(false)} />
          <div className="drawer-panel">
            {/* Header */}
            <div className="flex items-center gap-3 px-4 py-3 border-b flex-shrink-0"
              style={{ borderColor: 'var(--border)', background: 'var(--card)' }}>
              <Info size={14} style={{ color: '#38bdf8', flexShrink: 0 }} />
              <span className="text-sm font-mono font-semibold truncate flex-1 text-foreground/85">{container.name}</span>
              {inspectLoading && <Loader2 size={13} style={{ animation: 'spin 1s linear infinite', color: 'color-mix(in srgb, var(--foreground) 30%, transparent)' }} />}
              <button type="button" className="action-btn" title="Close" onClick={() => setInspectOpen(false)}><X size={13} /></button>
            </div>

            <div className="flex-1 overflow-y-auto" style={{ background: 'var(--ws-bg-editor)' }}>
              {inspectLoading && !inspect && (
                <div className="flex items-center justify-center h-32">
                  <Loader2 size={20} style={{ animation: 'spin 1s linear infinite', color: 'color-mix(in srgb, var(--foreground) 30%, transparent)' }} />
                </div>
              )}

              {inspect && (
                <>
                  {/* State */}
                  <div className="inspect-section">
                    <p className="inspect-section-title">State</p>
                    <div className="flex flex-wrap gap-2 mb-2">
                      <span className="status-badge" style={{ background: cfg.bg, borderColor: cfg.border, color: cfg.text }}>
                        <span className={`status-dot ${cfg.pulse ? 'pulse' : ''}`} style={{ background: cfg.dot }} />
                        {inspect.state.status}
                      </span>
                      {inspect.state.running    && <Tag label="running"    color="#34d399" />}
                      {inspect.state.paused     && <Tag label="paused"     color="#fbbf24" />}
                      {inspect.state.restarting && <Tag label="restarting" color="#a78bfa" />}
                    </div>
                    <table className="inspect-table">
                      <tbody>
                        <tr><th>Exit Code</th><td>{inspect.state.exitCode}</td></tr>
                        <tr><th>Started At</th><td>{fmt(inspect.state.startedAt)}</td></tr>
                        <tr><th>Finished At</th><td>{fmt(inspect.state.finishedAt)}</td></tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Image */}
                  <div className="inspect-section">
                    <p className="inspect-section-title">Image</p>
                    <span className="text-xs font-mono" style={{ color: '#38bdf8' }}>{inspect.image}</span>
                  </div>

                  {/* Ports */}
                  {inspect.ports?.length > 0 && (
                    <div className="inspect-section">
                      <p className="inspect-section-title">Ports</p>
                      <table className="inspect-table">
                        <thead><tr><th>Container Port</th><th>Host IP</th><th>Host Port</th></tr></thead>
                        <tbody>
                          {inspect.ports.map((p, i) => (
                            <tr key={i}>
                              <td>{p.containerPort}</td>
                              <td>{p.hostIp || '0.0.0.0'}</td>
                              <td>{p.hostPort}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Environment */}
                  {inspect.env?.length > 0 && (
                    <div className="inspect-section">
                      <div className="flex items-center justify-between mb-2">
                        <p className="inspect-section-title" style={{ marginBottom: 0 }}>Environment</p>
                        <button type="button" className="action-btn" title="Copy all env" onClick={handleCopyEnv}
                          style={{ width: 24, height: 24 }}>
                          {envCopied ? <CheckCircle2 size={10} style={{ color: '#34d399' }} /> : <Copy size={10} />}
                        </button>
                      </div>
                      <div className="env-list">
                        {inspect.env.map((e, i) => {
                          const eq = e.indexOf('=');
                          const key = eq >= 0 ? e.slice(0, eq) : e;
                          const val = eq >= 0 ? e.slice(eq + 1) : '';
                          return (
                            <span key={i} className="env-item">
                              <span className="env-key">{key}</span>
                              {eq >= 0 && <><span className="text-foreground/30">=</span><span className="env-val">{val}</span></>}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Mounts */}
                  {inspect.mounts?.length > 0 && (
                    <div className="inspect-section">
                      <p className="inspect-section-title">Mounts</p>
                      <table className="inspect-table">
                        <thead><tr><th>Source</th><th>Destination</th><th>Mode</th><th>RW</th></tr></thead>
                        <tbody>
                          {inspect.mounts.map((m, i) => (
                            <tr key={i}>
                              <td>{m.source}</td>
                              <td>{m.destination}</td>
                              <td>{m.mode}</td>
                              <td>{m.rw ? 'rw' : 'ro'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Network */}
                  <div className="inspect-section">
                    <p className="inspect-section-title">Network</p>
                    <table className="inspect-table">
                      <tbody>
                        <tr><th>Mode</th><td>{inspect.networkMode}</td></tr>
                        <tr>
                          <th>Networks</th>
                          <td>{inspect.networks?.join(', ') || '—'}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Restart Policy */}
                  <div className="inspect-section">
                    <p className="inspect-section-title">Restart Policy</p>
                    <table className="inspect-table">
                      <tbody>
                        <tr><th>Policy</th><td>{inspect.restartPolicy?.name || 'no'}</td></tr>
                        <tr><th>Max Retries</th><td>{inspect.restartPolicy?.maximumRetryCount ?? 0}</td></tr>
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}

      {/* ── Stats Popover ────────────────────────────────── */}
      {statsOpen && statsRect && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 55 }} onClick={() => setStatsOpen(false)} />
          <div className="stats-popover" style={{
            top: Math.min(statsRect.bottom + 8, window.innerHeight - 220),
            left: Math.max(8, statsRect.left - 220),
          }}>
            <div className="flex items-center justify-between mb-3">
              <span className="text-foreground/50" style={{ fontSize: 11, fontFamily: 'ui-monospace,monospace', fontWeight: 600 }}>
                {container.name}
              </span>
              <div className="flex items-center gap-1">
                <button type="button" className="action-btn" style={{ width: 24, height: 24 }}
                  title="Refresh" onClick={() => refetchStats()}>
                  <RefreshCw size={10} style={{ animation: statsLoading ? 'spin 1s linear infinite' : 'none' }} />
                </button>
                <button type="button" className="action-btn" style={{ width: 24, height: 24 }}
                  title="Close" onClick={() => setStatsOpen(false)}>
                  <X size={10} />
                </button>
              </div>
            </div>

            {statsLoading && !stats && (
              <div className="flex items-center justify-center" style={{ height: 80 }}>
                <Loader2 size={18} style={{ animation: 'spin 1s linear infinite', color: 'color-mix(in srgb, var(--foreground) 30%, transparent)' }} />
              </div>
            )}

            {stats && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* CPU */}
                <div>
                  <p className="stats-label">CPU</p>
                  <p className="stats-value">{stats.cpuPercent.toFixed(1)}%</p>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${Math.min(stats.cpuPercent, 100)}%`, background: '#38bdf8' }} />
                  </div>
                </div>
                {/* RAM */}
                <div>
                  <p className="stats-label">Memory</p>
                  <p className="stats-value">{stats.memoryUsageMb.toFixed(0)} MB</p>
                  <p className="stats-sub">of {stats.memoryLimitMb.toFixed(0)} MB — {stats.memoryPercent.toFixed(1)}%</p>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${Math.min(stats.memoryPercent, 100)}%`, background: '#a78bfa' }} />
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* ── Redeploy Dialog ──────────────────────────────── */}
      {redeployOpen && (
        <div className="inline-dialog-overlay">
          <div className="inline-dialog" style={{ border: '1px solid rgba(56,189,248,0.2)' }}>
            <div style={{ height: 2, background: 'linear-gradient(90deg, transparent, rgba(56,189,248,0.4), transparent)', marginBottom: 20, borderRadius: 1 }} />
            <p className="text-sm font-mono font-semibold mb-1 text-foreground/85">Redeploy Container</p>
            <p className="text-xs font-mono mb-4 text-foreground/35">{container.name}</p>

            <label className="text-xs font-mono mb-1 block text-foreground/45">Image Name</label>
            <input
              className="dialog-input mb-5"
              placeholder="nginx:latest"
              value={imageInput}
              onChange={e => setImageInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !redeployMut.isPending && imageInput && handleRedeploy()}
              autoFocus
            />

            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setRedeployOpen(false)} disabled={redeployMut.isPending}
                className="px-4 py-2 rounded-lg text-sm font-mono transition-colors disabled:opacity-40 text-foreground/35"
                style={{ border: '1px solid var(--border)', background: 'transparent' }}>
                Cancel
              </button>
              <button type="button" onClick={handleRedeploy}
                disabled={redeployMut.isPending || !imageInput.trim()}
                className="px-4 py-2 rounded-lg text-sm font-mono transition-colors disabled:opacity-50 flex items-center gap-1.5"
                style={{ color: '#38bdf8', background: 'rgba(56,189,248,0.1)', border: '1px solid rgba(56,189,248,0.22)' }}>
                {redeployMut.isPending
                  ? <><Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} /> Đang gửi…</>
                  : <><RefreshCw size={12} /> Redeploy</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Remove Confirm ───────────────────────────────── */}
      {removeOpen && (
        <ConfirmModal
          title="Remove Container"
          message={<>Remove container <strong className="text-foreground/85">{container.name}</strong>? This cannot be undone.</>}
          confirmLabel="Remove"
          danger
          isLoading={deleteMut.isPending}
          onConfirm={() => handleRemove(false)}
          onClose={() => setRemoveOpen(false)}
        />
      )}

      {/* ── Force Remove Confirm ─────────────────────────── */}
      {forceRemoveOpen && (
        <ConfirmModal
          title="Force Remove Container"
          message={<>Container <strong className="text-foreground/85">{container.name}</strong> is running. Force remove anyway?</>}
          confirmLabel="Force Remove"
          danger
          isLoading={deleteMut.isPending}
          onConfirm={() => handleRemove(true)}
          onClose={() => setForceRemoveOpen(false)}
        />
      )}
    </>
  );
}

function Tag({ label, color }: { label: string; color: string }) {
  return (
    <span style={{
      fontSize: 10, fontFamily: 'ui-monospace,monospace', fontWeight: 500,
      padding: '2px 8px', borderRadius: 999,
      background: `${color}18`, border: `1px solid ${color}33`, color,
    }}>
      {label}
    </span>
  );
}
