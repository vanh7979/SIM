import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pencil,
  PlusCircle,
  RefreshCw,
  Server,
  Trash2,
  X,
} from 'lucide-react';
import { serversApi, type ServerDto } from '@/api/servers';
import ServerFormModal from '@/components/server/ServerFormModal';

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
      style={{ animation: 'fadeUp 0.2s ease-out' }}
    >
      {isSuccess ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
      <span>{toast.message}</span>
      <button onClick={onClose} className="ml-1 opacity-50 hover:opacity-100 transition-opacity">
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
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [loading, setLoading] = useState(false);

  function handleConfirm() {
    setLoading(true);
    onConfirm();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}
    >
      <div
        className="w-full max-w-sm rounded-xl border border-white/[0.08] bg-[#0d0d0d] shadow-2xl p-6"
        style={{ animation: 'fadeUp 0.15s ease-out' }}
      >
        <div className="flex items-start gap-3 mb-4">
          <div className="p-2 rounded-lg bg-[#f87171]/10 border border-[#f87171]/20">
            <Trash2 size={16} className="text-[#f87171]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white/90">Delete Server</h3>
            <p className="text-xs text-white/40 mt-0.5">This action cannot be undone.</p>
          </div>
        </div>

        <p className="text-sm text-white/60 mb-5">
          Are you sure you want to delete{' '}
          <span className="text-white/90 font-mono font-medium">{server.name}</span>{' '}
          ({server.ipAddress})?
        </p>

        <div className="flex gap-2 justify-end">
          <button
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 rounded-lg text-sm font-mono text-white/40 border border-white/[0.07] hover:text-white/70 hover:bg-white/[0.05] transition-all duration-150"
          >
            Cancel
          </button>
          <button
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

// ─── Status Badge ─────────────────────────────────────────────────────────────

function ActiveBadge({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-mono border ${
        active
          ? 'bg-[#34d399]/10 border-[#34d399]/20 text-[#34d399]'
          : 'bg-[#f87171]/10 border-[#f87171]/20 text-[#f87171]'
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-[#34d399]' : 'bg-[#f87171]'}`}
      />
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

type ModalState =
  | { open: false }
  | { open: true; mode: 'create' }
  | { open: true; mode: 'edit'; server: ServerDto };

export default function AdminServersPage() {
  const [servers, setServers] = useState<ServerDto[]>([]);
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
      const data = await serversApi.getAll();
      setServers(data);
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
      showToast('success', `Server "${deleteTarget.name}" deleted.`);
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

  // ── Render ──────────────────────────────────────────────────────────────────

  const TH = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
    <th
      className={`px-4 py-3 text-left text-[11px] font-mono uppercase tracking-widest text-white/25 font-normal ${className}`}
    >
      {children}
    </th>
  );

  return (
    <div className="flex-1 overflow-y-auto bg-[#080808] px-10 py-12">
      {/* ── Page header ── */}
      <p className="text-xs font-mono uppercase tracking-widest text-white/25 mb-3">
        Admin
      </p>
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold text-white/90">Server Management</h1>
        <div className="flex items-center gap-2">
          {/* Refresh */}
          <button
            onClick={() => fetchServers(true)}
            disabled={refreshing || loading}
            className="p-2 rounded-lg text-white/30 border border-white/[0.07] hover:text-white/70 hover:bg-white/[0.05] transition-all duration-150 disabled:opacity-40"
            title="Refresh"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          </button>
          {/* Add Server */}
          <button
            onClick={() => setModal({ open: true, mode: 'create' })}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-mono font-medium bg-[#00ffb2] text-[#060a08] hover:bg-[#00e6a0] shadow-[0_0_16px_rgba(0,255,178,0.15)] hover:shadow-[0_0_24px_rgba(0,255,178,0.28)] active:scale-[0.98] transition-all duration-150"
          >
            <PlusCircle size={15} />
            Add Server
          </button>
        </div>
      </div>

      {/* ── Table ── */}
      <div className="rounded-xl border border-white/[0.07] overflow-hidden">
        <table className="w-full border-collapse">
          <thead className="bg-white/[0.025] border-b border-white/[0.06]">
            <tr>
              <TH>Name</TH>
              <TH>Public IP</TH>
              <TH>Internal IP</TH>
              <TH>Port</TH>
              <TH>Role</TH>
              <TH>Job Name</TH>
              <TH>Status</TH>
              <TH className="text-right">Actions</TH>
            </tr>
          </thead>
          <tbody>
            {/* Loading skeleton */}
            {loading && (
              <tr>
                <td colSpan={8} className="px-4 py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 size={20} className="animate-spin text-white/20" />
                    <span className="text-xs font-mono text-white/20">Loading servers…</span>
                  </div>
                </td>
              </tr>
            )}

            {/* Empty state */}
            {!loading && servers.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <Server size={28} className="text-white/10" />
                    <p className="text-sm font-mono text-white/25">No servers registered yet.</p>
                    <button
                      onClick={() => setModal({ open: true, mode: 'create' })}
                      className="mt-1 text-xs font-mono text-[#00ffb2]/60 hover:text-[#00ffb2] transition-colors duration-150"
                    >
                      + Add your first server
                    </button>
                  </div>
                </td>
              </tr>
            )}

            {/* Data rows */}
            {!loading &&
              servers.map((srv) => (
                <ServerRow
                  key={srv.id}
                  server={srv}
                  onEdit={() => setModal({ open: true, mode: 'edit', server: srv })}
                  onDelete={() => setDeleteTarget(srv)}
                />
              ))}
          </tbody>
        </table>
      </div>

      {/* ── Footer count ── */}
      {!loading && servers.length > 0 && (
        <p className="mt-3 text-[11px] font-mono text-white/20">
          {servers.length} server{servers.length !== 1 ? 's' : ''}
        </p>
      )}

      {/* ── Modals ── */}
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

      {/* ── Toast ── */}
      {toast && <Toast toast={toast} onClose={() => setToast(null)} />}
    </div>
  );
}

// ─── Server Row ───────────────────────────────────────────────────────────────

function ServerRow({
  server,
  onEdit,
  onDelete,
}: {
  server: ServerDto;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <tr
      style={{ background: hovered ? 'rgba(255,255,255,0.025)' : 'transparent' }}
      className="border-b border-white/[0.04] last:border-0 transition-colors duration-100"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <td className="px-4 py-3">
        <span className="text-sm font-mono text-white/85">{server.name}</span>
      </td>
      <td className="px-4 py-3">
        <span className="text-sm font-mono text-white/55">{server.ipAddress}</span>
      </td>
      <td className="px-4 py-3">
        <span className="text-xs font-mono text-white/45">{server.internalIp || <span className="text-white/20 italic">—</span>}</span>
      </td>
      <td className="px-4 py-3">
        <span className="text-xs font-mono text-white/40">{server.agentPort}</span>
      </td>
      <td className="px-4 py-3">
        <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.07] text-white/50">
          {server.role}
        </span>
      </td>
      <td className="px-4 py-3">
        <span className="text-xs font-mono text-white/40 truncate max-w-[160px] block">
          {server.jobName || <span className="text-white/15 italic">—</span>}
        </span>
      </td>
      <td className="px-4 py-3">
        <ActiveBadge active={server.isActive} />
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-1.5 justify-end">
          <button
            onClick={onEdit}
            title="Edit server"
            className="p-1.5 rounded-lg text-white/25 hover:text-[#00ffb2] hover:bg-[#00ffb2]/[0.08] border border-transparent hover:border-[#00ffb2]/15 transition-all duration-150"
          >
            <Pencil size={13} />
          </button>
          <button
            onClick={onDelete}
            title="Delete server"
            className="p-1.5 rounded-lg text-white/25 hover:text-[#f87171] hover:bg-[#f87171]/[0.08] border border-transparent hover:border-[#f87171]/15 transition-all duration-150"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </td>
    </tr>
  );
}
