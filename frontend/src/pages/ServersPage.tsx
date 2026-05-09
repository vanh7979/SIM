import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BarChart2,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Pencil,
  PlusCircle,
  RefreshCw,
  Server,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { serversApi, type ServerDto } from '@/api/servers';
import type { Server as ServerStatus } from '@/types';
import ServerFormModal from '@/components/server/ServerFormModal';
import { useAuthStore, selectRole } from '@/store/authStore';
import '@/styles/servers.css';

const GRAFANA_FLEET_URL =
  'http://101.96.66.225:8001/d/sim-fleet-overview/f09f8c90-master-e28094-fleet-overview?orgId=1&from=now-1h&to=now&timezone=browser&refresh=10s';

// ─── Toast ────────────────────────────────────────────────────────────────────

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

function Toast({ toast, onClose }: { toast: ToastState; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 4000);
    return () => clearTimeout(t);
  }, [toast, onClose]);

  const isSuccess = toast.type === 'success';
  return (
    <div
      className={`fixed bottom-6 right-6 z-[100] flex items-center gap-3 px-4 py-3 rounded-xl border text-sm font-mono shadow-2xl ${
        isSuccess
          ? 'bg-[#34d399]/10 border-[#34d399]/25 text-[#34d399]'
          : 'bg-[#f87171]/10 border-[#f87171]/25 text-[#f87171]'
      }`}
    >
      {isSuccess ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
      <span>{toast.message}</span>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={onClose}
        className="ml-1 opacity-50 hover:opacity-100 transition-opacity"
      >
        <X size={13} />
      </button>
    </div>
  );
}

// ─── Delete Confirm Dialog ────────────────────────────────────────────────────

function DeleteConfirmDialog({
  server,
  onConfirm,
  onCancel,
}: {
  server: ServerDto;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}) {
  const [loading, setLoading] = useState(false);

  async function handleConfirm() {
    setLoading(true);
    await onConfirm();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card shadow-2xl p-6">
        <div className="flex items-start gap-3 mb-4">
          <div className="p-2 rounded-lg bg-[#f87171]/10 border border-[#f87171]/20">
            <Trash2 size={16} className="text-[#f87171]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground/90">Delete Server</h3>
            <p className="text-xs text-foreground/40 mt-0.5">This action cannot be undone.</p>
          </div>
        </div>
        <p className="text-sm text-foreground/60 mb-5">
          Are you sure you want to delete{' '}
          <span className="text-foreground/90 font-mono font-medium">{server.name}</span>{' '}
          (<span className="font-mono">{server.ipAddress}</span>)?
        </p>
        <div className="flex gap-2 justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 rounded-lg text-sm font-mono text-foreground/40 border border-border hover:text-foreground/70 hover:bg-muted transition-all duration-150"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={loading}
            className="px-4 py-2 rounded-lg text-sm font-mono font-medium bg-[#f87171]/15 border border-[#f87171]/25 text-[#f87171] hover:bg-[#f87171]/25 transition-all duration-150 flex items-center gap-2 disabled:opacity-50"
          >
            {loading && <Loader2 size={13} className="animate-spin" />}
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Server Card ──────────────────────────────────────────────────────────────

function ServerCard({
  server,
  liveStatus,
  onEdit,
  onDelete,
  isAdmin,
}: {
  server: ServerDto;
  liveStatus: 'UP' | 'DOWN' | 'UNKNOWN' | null;
  onEdit: () => void;
  onDelete: () => void;
  isAdmin: boolean;
}) {
  const navigate = useNavigate();

  let badge: { label: string; className: string; dotClass: string; cardDown: boolean };
  if (!server.isActive) {
    badge = { label: 'Disabled', className: 'status-pill-disabled', dotClass: 'status-dot-disabled', cardDown: true };
  } else if (liveStatus === 'UP') {
    badge = { label: 'Active', className: 'status-pill-up', dotClass: 'status-dot-up', cardDown: false };
  } else if (liveStatus === 'DOWN') {
    badge = { label: 'Inactive', className: 'status-pill-down', dotClass: 'status-dot-down', cardDown: true };
  } else {
    badge = { label: 'Active', className: 'status-pill-up', dotClass: 'status-dot-up', cardDown: false };
  }

  return (
    <div className={`server-card${badge.cardDown ? ' is-down' : ''}`}>
      <div className={`card-accent ${badge.cardDown ? 'card-accent-off' : 'card-accent-up'}`} />

      <div className="flex flex-col gap-5 p-6">

        {/* Header — icon + name + status */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="server-icon-badge">
              <Server size={18} strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold tracking-tight leading-tight truncate text-foreground/90">
                {server.name}
              </p>
              <p className="text-xs font-mono mt-0.5 text-foreground/30 truncate">
                {server.ipAddress || '—'}
              </p>
            </div>
          </div>

          {/* Active / Inactive / Disabled pill */}
          <span className={`status-pill shrink-0 ${badge.className}`}>
            <span className={`status-dot ${badge.dotClass}`} />
            {badge.label}
          </span>
        </div>

        {/* Role */}
        <div className="flex items-center gap-2">
          <span className="role-badge">{server.role}</span>
        </div>

        {/* Info rows */}
        <div className="space-y-2.5">
          <InfoRow label="Internal IP" value={server.internalIp} mono />
          <InfoRow label="Agent Port"  value={server.agentPort ? String(server.agentPort) : null} mono />
          <InfoRow label="Job"         value={server.jobName || null} />
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 pt-1 card-divider">
          {/* Details */}
          <button
            type="button"
            onClick={() => navigate(`/servers/${server.id}`)}
            className="server-btn-primary"
          >
            Details <ArrowRight size={14} strokeWidth={2.5} />
          </button>

          {/* Terminal */}
          <button
            type="button"
            aria-label="Open terminal"
            title="Open terminal"
            onClick={() => navigate(`/servers/${server.id}?tab=terminal`)}
            className="server-btn-icon"
          >
            <Terminal size={15} strokeWidth={2} />
          </button>

          {/* Edit */}
          {isAdmin && (
            <button
              type="button"
              aria-label="Edit server"
              title="Edit"
              onClick={onEdit}
              className="server-btn-icon hover:!text-[#00ffb2] hover:!border-[#00ffb2]/20 hover:!bg-[#00ffb2]/[0.07]"
            >
              <Pencil size={14} strokeWidth={2} />
            </button>
          )}

          {/* Delete */}
          {isAdmin && (
            <button
              type="button"
              aria-label="Delete server"
              title="Delete server"
              onClick={onDelete}
              className="server-btn-icon hover:!text-[#f87171] hover:!border-[#f87171]/20 hover:!bg-[#f87171]/[0.07]"
            >
              <Trash2 size={14} strokeWidth={2} />
            </button>
          )}
        </div>

      </div>
    </div>
  );
}

function InfoRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string | null | undefined;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[10px] font-mono uppercase tracking-widest text-foreground/25">{label}</span>
      <span
        className={`text-xs truncate max-w-[160px] text-right ${
          value ? (mono ? 'font-mono text-foreground/50' : 'text-foreground/45') : 'text-foreground/15 italic'
        }`}
      >
        {value || '—'}
      </span>
    </div>
  );
}

// ─── Skeleton Card ────────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="server-skeleton">
      <div className="card-accent card-accent-off" />
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-center gap-3">
          <div className="skeleton-circle" />
          <div className="flex flex-col gap-2 flex-1">
            <div className="skeleton-block h-3.5 w-32" />
            <div className="skeleton-block h-2.5 w-24" />
          </div>
        </div>
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex justify-between">
              <div className="skeleton-block h-2 w-16" />
              <div className="skeleton-block h-2 w-24" />
            </div>
          ))}
        </div>
        <div className="skeleton-block h-10 rounded-xl" />
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

type ModalState =
  | { open: false }
  | { open: true; mode: 'create' }
  | { open: true; mode: 'edit'; server: ServerDto };

export default function ServersPage() {
  const role    = useAuthStore(selectRole);
  const isAdmin = role === 'Admin';

  const [servers, setServers] = useState<ServerDto[]>([]);
  const [statusMap, setStatusMap] = useState<Record<string, 'UP' | 'DOWN' | 'UNKNOWN'>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [modal, setModal] = useState<ModalState>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<ServerDto | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
  }, []);

  const fetchServers = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const [data, statuses] = await Promise.all([
        serversApi.getServers(),
        serversApi.getStatus().catch(() => [] as ServerStatus[]),
      ]);
      setServers(data);
      const map: Record<string, 'UP' | 'DOWN' | 'UNKNOWN'> = {};
      for (const s of statuses) map[s.id] = s.status;
      setStatusMap(map);
    } catch (err: any) {
      showToast('error', err?.message ?? 'Failed to load servers.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchServers();
  }, [fetchServers]);

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await serversApi.deleteServer(deleteTarget.id);
      showToast('success', `Server "${deleteTarget.name}" deleted successfully.`);
      setDeleteTarget(null);
      fetchServers(true);
    } catch (err: any) {
      showToast('error', err?.message ?? 'Failed to delete server.');
      setDeleteTarget(null);
    }
  }

  function handleModalSuccess(message: string) {
    showToast('success', message);
    fetchServers(true);
  }

  const activeCount   = servers.filter((s) => s.isActive && statusMap[s.id] === 'UP').length;
  const inactiveCount = servers.filter((s) => s.isActive && statusMap[s.id] === 'DOWN').length;

  return (
    <div className="min-h-screen bg-background">
      <div className="servers-bg-grid" />

      <div className="relative max-w-6xl mx-auto px-4 py-8 sm:px-8 sm:py-12">

        {/* Page header */}
        <div className="flex flex-wrap items-end justify-between mb-8 sm:mb-12 gap-4 sm:gap-8">
          <div>
            <p className="page-eyebrow">Infrastructure</p>
            <h1 className="text-[28px] sm:text-[36px] font-bold tracking-tight leading-none text-foreground/95">
              Servers
            </h1>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 pb-1 flex-wrap">
            {/* Stats */}
            {!loading && servers.length > 0 && (
              <>
                <div className="text-right">
                  <p className="text-[28px] font-bold font-mono tabular-nums leading-none text-[#34d399]">{activeCount}</p>
                  <p className="stat-counter-label">active</p>
                </div>
                <div className="stat-divider" />
                <div className="text-right">
                  <p className={`text-[28px] font-bold font-mono tabular-nums leading-none ${inactiveCount > 0 ? 'text-[#f87171]' : 'text-foreground/20'}`}>{inactiveCount}</p>
                  <p className="stat-counter-label">inactive</p>
                </div>
                <div className="stat-divider" />
                <div className="text-right">
                  <p className="text-[28px] font-bold font-mono tabular-nums leading-none text-foreground/55">{servers.length}</p>
                  <p className="stat-counter-label">total</p>
                </div>
                <div className="stat-divider" />
              </>
            )}

            {/* Controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fetchServers(true)}
                disabled={refreshing || loading}
                title="Refresh"
                className="p-2 rounded-lg text-foreground/30 border border-border hover:text-foreground/70 hover:bg-muted transition-all duration-150 disabled:opacity-40"
              >
                <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
              </button>

              {/* Fleet Dashboard — opens Grafana in a new tab */}
              <a
                href={GRAFANA_FLEET_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-mono border border-border
                  text-foreground/45 hover:text-foreground/75 hover:bg-muted hover:border-border/80
                  transition-all duration-150 select-none"
              >
                <BarChart2 size={14} />
                <span className="hidden sm:inline">Fleet Dashboard</span>
                <ExternalLink size={12} className="opacity-50" />
              </a>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setModal({ open: true, mode: 'create' })}
                  className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-mono font-medium bg-[#00ffb2] text-[#060a08] hover:bg-[#00e6a0] shadow-[0_0_16px_rgba(0,255,178,0.15)] hover:shadow-[0_0_24px_rgba(0,255,178,0.28)] active:scale-[0.98] transition-all duration-150"
                >
                  <PlusCircle size={15} />
                  <span className="hidden sm:inline">Add Server</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => <SkeletonCard key={i} />)}
          </div>
        ) : servers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-32 gap-4">
            <div className="server-icon-badge w-14 h-14 rounded-2xl opacity-40">
              <Server size={24} strokeWidth={1.5} />
            </div>
            {isAdmin ? (
              <>
                <p className="text-sm font-mono text-foreground/25">No servers registered yet.</p>
                <button
                  type="button"
                  onClick={() => setModal({ open: true, mode: 'create' })}
                  className="mt-1 text-xs font-mono text-[#00ffb2]/60 hover:text-[#00ffb2] transition-colors duration-150"
                >
                  + Add your first server
                </button>
              </>
            ) : (
              <>
                <p className="text-sm font-mono text-foreground/25">You don't have access to any servers.</p>
                <p className="text-xs font-mono text-foreground/20">Contact your administrator to request access.</p>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {servers.map((srv) => (
              <ServerCard
                key={srv.id}
                server={srv}
                liveStatus={statusMap[srv.id] ?? null}
                isAdmin={isAdmin}
                onEdit={() => setModal({ open: true, mode: 'edit', server: srv })}
                onDelete={() => setDeleteTarget(srv)}
              />
            ))}
          </div>
        )}

      </div>

      {/* Modals */}
      {modal.open && modal.mode === 'create' && (
        <ServerFormModal
          mode="create"
          onClose={() => setModal({ open: false })}
          onSuccess={handleModalSuccess}
          onError={(msg) => showToast('error', msg)}
        />
      )}
      {modal.open && modal.mode === 'edit' && (
        <ServerFormModal
          mode="edit"
          initialData={modal.server}
          onClose={() => setModal({ open: false })}
          onSuccess={handleModalSuccess}
          onError={(msg) => showToast('error', msg)}
        />
      )}
      {deleteTarget && (
        <DeleteConfirmDialog
          server={deleteTarget}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {toast && <Toast toast={toast} onClose={() => setToast(null)} />}
    </div>
  );
}
