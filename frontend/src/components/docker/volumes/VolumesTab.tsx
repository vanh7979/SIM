import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Loader2, RefreshCw } from 'lucide-react';
import { getVolumes, createVolume, deleteVolume } from '@/api/docker';
import type { DockerVolume } from '@/api/docker';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { toast } from '@/store/toastStore';

interface Props { serverId: string }

export default function VolumesTab({ serverId }: Props) {
  const qc = useQueryClient();

  const [createOpen,  setCreateOpen]  = useState(false);
  const [nameInput,   setNameInput]   = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DockerVolume | null>(null);

  const { data: volumes = [], isFetching, isLoading, error, refetch } = useQuery({
    queryKey: ['docker-volumes', serverId],
    queryFn: () => getVolumes(serverId),
    enabled: !!serverId,
  });

  const createMut = useMutation({
    mutationFn: (name: string) => createVolume(serverId, name),
    onSuccess: (vol) => {
      toast.success(`Volume "${vol.name}" created`);
      setCreateOpen(false);
      setNameInput('');
      qc.invalidateQueries({ queryKey: ['docker-volumes', serverId] });
    },
    onError: (err: any) => toast.error(err?.message ?? 'Create failed'),
  });

  const deleteMut = useMutation({
    mutationFn: (name: string) => deleteVolume(serverId, name),
    onSuccess: () => {
      toast.success('Volume removed');
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ['docker-volumes', serverId] });
    },
    onError: (err: any) => toast.error(err?.message ?? 'Delete failed'),
  });

  return (
    <div className="flex flex-col h-full p-6 overflow-hidden bg-background">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 flex-shrink-0">
        <div>
          <h3 className="text-base font-mono font-semibold text-foreground/90">Volumes</h3>
          <p className="text-xs font-mono text-foreground/35 mt-0.5">{volumes.length} volumes</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="action-btn" title="Refresh" onClick={() => refetch()}>
            <RefreshCw size={12} style={{ animation: isFetching ? 'spin 1s linear infinite' : 'none' }} />
          </button>
          <button type="button" onClick={() => setCreateOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-all"
            style={{ background: 'rgba(52,211,153,0.1)', border: '1px solid rgba(52,211,153,0.25)', color: '#34d399' }}>
            <Plus size={12} /> Create Volume
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="flex flex-col flex-1 overflow-hidden rounded-xl" style={{ border: '1px solid var(--border)', background: 'var(--card)' }}>
        <div style={{
          display: 'grid', gridTemplateColumns: 'minmax(0,2fr) 80px minmax(0,2fr) 70px 100px 60px',
          padding: '0 16px', height: 36, alignItems: 'center',
          borderBottom: '1px solid var(--border)',
          background: 'color-mix(in srgb, var(--foreground) 2%, transparent)',
        }}>
          {['Name', 'Driver', 'Mountpoint', 'Scope', 'Created', 'Actions'].map(h => (
            <span key={h} className="text-xs font-mono uppercase tracking-[0.18em] text-foreground/28">{h}</span>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto">
          {isLoading && (
            <div className="flex items-center justify-center h-24">
              <Loader2 size={18} className="animate-spin text-foreground/30" />
            </div>
          )}
          {error && (
            <div className="m-4 p-3 rounded-lg text-xs font-mono" style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)', color: '#f87171' }}>
              {(error as any)?.message ?? 'Failed to load volumes'}
            </div>
          )}
          {!isLoading && volumes.length === 0 && !error && (
            <div className="flex items-center justify-center h-24 text-sm font-mono text-foreground/30">No volumes found</div>
          )}
          {volumes.map(vol => (
            <VolumeRow key={vol.name} volume={vol} onDelete={() => setDeleteTarget(vol)} />
          ))}
        </div>
      </div>

      {/* Create Dialog */}
      {createOpen && (
        <div className="inline-dialog-overlay">
          <div className="inline-dialog" style={{ border: '1px solid rgba(52,211,153,0.2)' }}>
            <div style={{ height: 2, background: 'linear-gradient(90deg,transparent,rgba(52,211,153,0.4),transparent)', marginBottom: 20, borderRadius: 1 }} />
            <p className="text-sm font-mono font-semibold mb-4 text-foreground/85">Create Volume</p>
            <label className="text-xs font-mono mb-1 block text-foreground/45">Volume Name</label>
            <input className="dialog-input mb-5" placeholder="my-volume" value={nameInput}
              onChange={e => setNameInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !createMut.isPending && nameInput && createMut.mutate(nameInput)}
              autoFocus />
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setCreateOpen(false)} disabled={createMut.isPending}
                className="px-4 py-2 rounded-lg text-sm font-mono disabled:opacity-40 text-foreground/35"
                style={{ border: '1px solid var(--border)', background: 'transparent' }}>
                Cancel
              </button>
              <button type="button" onClick={() => createMut.mutate(nameInput)}
                disabled={createMut.isPending || !nameInput.trim()}
                className="px-4 py-2 rounded-lg text-sm font-mono disabled:opacity-50 flex items-center gap-1.5"
                style={{ color: '#34d399', background: 'rgba(52,211,153,0.1)', border: '1px solid rgba(52,211,153,0.22)' }}>
                {createMut.isPending ? <><Loader2 size={12} className="animate-spin" /> Creating…</> : <><Plus size={12} /> Create</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {deleteTarget && (
        <ConfirmModal
          title="Remove Volume"
          message={<>Remove volume <strong className="text-foreground/85">{deleteTarget.name}</strong>?{' '}
            <span style={{ color: '#f87171' }}>Volume data will be permanently deleted.</span></>}
          confirmLabel="Remove"
          danger
          isLoading={deleteMut.isPending}
          onConfirm={() => deleteMut.mutate(deleteTarget.name)}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}

function VolumeRow({ volume, onDelete }: { volume: DockerVolume; onDelete: () => void }) {
  return (
    <div style={{
      display: 'grid', gridTemplateColumns: 'minmax(0,2fr) 80px minmax(0,2fr) 70px 100px 60px',
      padding: '0 16px', height: 48, alignItems: 'center',
      borderBottom: '1px solid var(--border)', transition: 'background 0.12s',
    }}
      onMouseEnter={e => (e.currentTarget.style.background = 'var(--muted)')}
      onMouseLeave={e => (e.currentTarget.style.background = '')}>
      <span className="text-sm font-mono truncate text-foreground/85 pr-3">{volume.name}</span>
      <span className="text-xs font-mono text-foreground/55">{volume.driver}</span>
      <span className="text-xs font-mono truncate text-foreground/40 pr-3">{volume.mountpoint}</span>
      <span className="text-xs font-mono text-foreground/40">{volume.scope ?? '—'}</span>
      <span className="text-xs font-mono text-foreground/40">{volume.created ? new Date(volume.created).toLocaleDateString() : '—'}</span>
      <div>
        <button type="button" className="action-btn danger" title="Remove volume" onClick={onDelete}>
          <Trash2 size={11} />
        </button>
      </div>
    </div>
  );
}
