import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Download, Trash2, Loader2, RefreshCw } from 'lucide-react';
import { getImages, pullImage, deleteImage } from '@/api/docker';
import type { DockerImage } from '@/api/docker';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { toast } from '@/store/toastStore';

interface Props { serverId: string }

function fmtSize(bytes: number) {
  if (bytes >= 1_073_741_824) return `${(bytes / 1_073_741_824).toFixed(2)} GB`;
  return `${(bytes / 1_048_576).toFixed(1)} MB`;
}

function fmtRelative(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86_400_000);
  if (d > 0) return `${d}d ago`;
  const h = Math.floor(diff / 3_600_000);
  if (h > 0) return `${h}h ago`;
  return `${Math.floor(diff / 60_000)}m ago`;
}

export default function ImagesTab({ serverId }: Props) {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');

  /* Pull dialog */
  const [pullOpen,  setPullOpen]  = useState(false);
  const [pullInput, setPullInput] = useState('');

  /* Delete confirm */
  const [deleteTarget, setDeleteTarget] = useState<DockerImage | null>(null);
  const [forceDelete,  setForceDelete]  = useState(false);

  const { data: images = [], isFetching, isLoading, error, refetch } = useQuery({
    queryKey: ['docker-images', serverId],
    queryFn: () => getImages(serverId),
    enabled: !!serverId,
  });

  const pullMut = useMutation({
    mutationFn: (name: string) => pullImage(serverId, name),
    onSuccess: (res) => {
      toast.success(`Pulled ${res.tags?.[0] ?? res.id} — ${fmtSize(res.size)}`);
      setPullOpen(false);
      setPullInput('');
      qc.invalidateQueries({ queryKey: ['docker-images', serverId] });
    },
    onError: (err: any) => toast.error(err?.message ?? 'Pull failed'),
  });

  const deleteMut = useMutation({
    mutationFn: ({ id, force }: { id: string; force: boolean }) => deleteImage(serverId, id, force),
    onSuccess: () => {
      toast.success('Image removed');
      setDeleteTarget(null);
      setForceDelete(false);
      qc.invalidateQueries({ queryKey: ['docker-images', serverId] });
    },
    onError: (err: any) => {
      if (err?.statusCode === 409 && !forceDelete) {
        setForceDelete(true);
      } else {
        toast.error(err?.message ?? 'Delete failed');
      }
    },
  });

  const handleDelete = (force: boolean) => {
    if (!deleteTarget) return;
    deleteMut.mutate({ id: deleteTarget.id, force });
  };

  const filtered = images.filter(img =>
    img.tags?.some(t => t.toLowerCase().includes(search.toLowerCase())) ||
    img.id.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full p-6 overflow-hidden bg-background">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 flex-shrink-0">
        <div>
          <h3 className="text-base font-mono font-semibold text-foreground/90">Images</h3>
          <p className="text-xs font-mono text-foreground/35 mt-0.5">{images.length} images</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground/30" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Filter by tag…"
              className="h-8 w-48 pl-8 pr-3 text-xs font-mono outline-none rounded-lg bg-transparent text-foreground/75"
              style={{ border: '1px solid var(--border)' }} />
          </div>
          <button type="button" className="action-btn" title="Refresh" onClick={() => refetch()}>
            <RefreshCw size={12} style={{ animation: isFetching ? 'spin 1s linear infinite' : 'none' }} />
          </button>
          <button type="button" onClick={() => setPullOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-all"
            style={{ background: 'rgba(56,189,248,0.1)', border: '1px solid rgba(56,189,248,0.25)', color: '#38bdf8' }}>
            <Download size={12} /> Pull Image
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="flex flex-col flex-1 overflow-hidden rounded-xl" style={{ border: '1px solid var(--border)', background: 'var(--card)' }}>
        <div style={{
          display: 'grid', gridTemplateColumns: 'minmax(0,3fr) 90px 100px 80px',
          padding: '0 16px', height: 36, alignItems: 'center',
          borderBottom: '1px solid var(--border)',
          background: 'color-mix(in srgb, var(--foreground) 2%, transparent)',
        }}>
          {['Tags', 'Size', 'Created', 'Actions'].map(h => (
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
              {(error as any)?.message ?? 'Failed to load images'}
            </div>
          )}
          {!isLoading && filtered.length === 0 && !error && (
            <div className="flex items-center justify-center h-24 text-sm font-mono text-foreground/30">No images found</div>
          )}
          {filtered.map((img) => (
            <ImageRow key={img.id} image={img} onDelete={() => { setDeleteTarget(img); setForceDelete(false); }} />
          ))}
        </div>
      </div>

      {/* Pull Dialog */}
      {pullOpen && (
        <div className="inline-dialog-overlay">
          <div className="inline-dialog" style={{ border: '1px solid rgba(56,189,248,0.2)' }}>
            <div style={{ height: 2, background: 'linear-gradient(90deg,transparent,rgba(56,189,248,0.4),transparent)', marginBottom: 20, borderRadius: 1 }} />
            <p className="text-sm font-mono font-semibold mb-4 text-foreground/85">Pull Image</p>
            <label className="text-xs font-mono mb-1 block text-foreground/45">Image Name</label>
            <input className="dialog-input mb-5" placeholder="nginx:latest" value={pullInput}
              onChange={e => setPullInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !pullMut.isPending && pullInput && pullMut.mutate(pullInput)}
              autoFocus />
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setPullOpen(false)} disabled={pullMut.isPending}
                className="px-4 py-2 rounded-lg text-sm font-mono disabled:opacity-40 text-foreground/35"
                style={{ border: '1px solid var(--border)', background: 'transparent' }}>
                Cancel
              </button>
              <button type="button" onClick={() => pullMut.mutate(pullInput)}
                disabled={pullMut.isPending || !pullInput.trim()}
                className="px-4 py-2 rounded-lg text-sm font-mono disabled:opacity-50 flex items-center gap-1.5"
                style={{ color: '#38bdf8', background: 'rgba(56,189,248,0.1)', border: '1px solid rgba(56,189,248,0.22)' }}>
                {pullMut.isPending ? <><Loader2 size={12} className="animate-spin" /> Pulling…</> : <><Download size={12} /> Pull</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {deleteTarget && !forceDelete && (
        <ConfirmModal
          title="Remove Image"
          message={<>Remove image <strong className="text-foreground/85">{deleteTarget.tags?.[0] ?? deleteTarget.id}</strong>?</>}
          confirmLabel="Remove"
          danger
          isLoading={deleteMut.isPending}
          onConfirm={() => handleDelete(false)}
          onClose={() => setDeleteTarget(null)}
        />
      )}
      {deleteTarget && forceDelete && (
        <ConfirmModal
          title="Force Remove Image"
          message={<>Image is in use. Force remove <strong className="text-foreground/85">{deleteTarget.tags?.[0] ?? deleteTarget.id}</strong>?</>}
          confirmLabel="Force Remove"
          danger
          isLoading={deleteMut.isPending}
          onConfirm={() => handleDelete(true)}
          onClose={() => { setDeleteTarget(null); setForceDelete(false); }}
        />
      )}
    </div>
  );
}

function ImageRow({ image, onDelete }: { image: DockerImage; onDelete: () => void }) {
  const visibleTags = image.tags?.slice(0, 2) ?? [];
  const extra = (image.tags?.length ?? 0) - 2;

  return (
    <div style={{
      display: 'grid', gridTemplateColumns: 'minmax(0,3fr) 90px 100px 80px',
      padding: '0 16px', height: 48, alignItems: 'center',
      borderBottom: '1px solid var(--border)',
      transition: 'background 0.12s',
    }}
      onMouseEnter={e => (e.currentTarget.style.background = 'var(--muted)')}
      onMouseLeave={e => (e.currentTarget.style.background = '')}>
      <div className="flex items-center gap-1.5 flex-wrap pr-3">
        {visibleTags.map(t => (
          <span key={t} className="text-xs font-mono px-2 py-0.5 rounded-md"
            style={{ background: 'rgba(56,189,248,0.1)', border: '1px solid rgba(56,189,248,0.2)', color: '#38bdf8' }}>
            {t}
          </span>
        ))}
        {extra > 0 && (
          <span className="text-xs font-mono px-2 py-0.5 rounded-md text-foreground/40"
            style={{ background: 'var(--muted)', border: '1px solid var(--border)' }}>
            +{extra}
          </span>
        )}
        {(!image.tags || image.tags.length === 0) && (
          <span className="text-xs font-mono text-foreground/30">{image.id.slice(0, 12)}</span>
        )}
      </div>
      <span className="text-xs font-mono text-foreground/55">{fmtSize(image.size)}</span>
      <span className="text-xs font-mono text-foreground/40">{image.created ? fmtRelative(image.created) : '—'}</span>
      <div>
        <button type="button" className="action-btn danger" title="Remove image" onClick={onDelete}>
          <Trash2 size={11} />
        </button>
      </div>
    </div>
  );
}
