import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Loader2, FileCode2, RefreshCw } from 'lucide-react';
import { getDeployHistory } from '@/api/docker';
import type { DeployHistory } from '@/api/docker';

interface Props { serverId: string }

function fmtTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString();
}

/** True when the entry is a container redeploy (not a compose file run) */
function isRedeploy(entry: DeployHistory) {
  return !!entry.imageName || entry.filePath.startsWith('container:');
}

function TypeBadge({ entry }: { entry: DeployHistory }) {
  if (isRedeploy(entry)) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded"
        style={{ background: 'rgba(167,139,250,0.12)', border: '1px solid rgba(167,139,250,0.25)', color: '#a78bfa', whiteSpace: 'nowrap' }}>
        <RefreshCw size={9} />
        Redeploy
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded"
      style={{ background: 'rgba(56,189,248,0.10)', border: '1px solid rgba(56,189,248,0.2)', color: '#38bdf8', whiteSpace: 'nowrap' }}>
      <FileCode2 size={9} />
      Compose
    </span>
  );
}

function FilePathCell({ entry }: { entry: DeployHistory }) {
  if (isRedeploy(entry)) {
    const containerName = entry.filePath.startsWith('container:')
      ? entry.filePath.slice('container:'.length)
      : entry.filePath;
    return (
      <span className="text-xs font-mono truncate text-foreground/50 pr-2" title={containerName}>
        {containerName}
      </span>
    );
  }
  return (
    <span className="text-xs font-mono truncate text-foreground/65 pr-2" title={entry.filePath}>
      {entry.filePath}
    </span>
  );
}

function ImageNameCell({ entry }: { entry: DeployHistory }) {
  if (isRedeploy(entry) && entry.imageName) {
    return (
      <span className="text-xs font-mono truncate pr-2" style={{ color: '#a78bfa' }} title={entry.imageName}>
        {entry.imageName}
      </span>
    );
  }
  return <span style={{ opacity: 0.25, fontSize: 11 }}>—</span>;
}

function ExpandedRow({ entry }: { entry: DeployHistory }) {
  return (
    <div style={{
      gridColumn: '1 / -1',
      background: 'var(--ws-bg-editor)',
      borderTop: '1px solid var(--border)',
      padding: '12px 16px',
    }}>
      {isRedeploy(entry) && entry.imageName && (
        <div className="mb-3">
          <p className="text-xs font-mono mb-1 text-foreground/35">image</p>
          <code className="text-xs font-mono px-2 py-1 rounded"
            style={{ background: 'rgba(167,139,250,0.1)', color: '#a78bfa', border: '1px solid rgba(167,139,250,0.2)' }}>
            {entry.imageName}
          </code>
        </div>
      )}
      {entry.stdout && (
        <div className="mb-3">
          <p className="text-xs font-mono mb-1 text-foreground/35">stdout</p>
          <pre style={{
            fontSize: 11, fontFamily: 'ui-monospace,monospace',
            background: 'var(--ws-bg-editor)', color: '#4ade80',
            padding: '10px 12px', borderRadius: 6,
            overflowX: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-all',
            maxHeight: 200, overflowY: 'auto',
            border: '1px solid rgba(74,222,128,0.15)',
          }}>
            {entry.stdout}
          </pre>
        </div>
      )}
      {entry.stderr && (
        <div>
          <p className="text-xs font-mono mb-1 text-foreground/35">stderr</p>
          <pre style={{
            fontSize: 11, fontFamily: 'ui-monospace,monospace',
            background: 'var(--ws-bg-editor)', color: '#f87171',
            padding: '10px 12px', borderRadius: 6,
            overflowX: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-all',
            maxHeight: 200, overflowY: 'auto',
            border: '1px solid rgba(248,113,113,0.15)',
          }}>
            {entry.stderr}
          </pre>
        </div>
      )}
    </div>
  );
}

function HistoryRow({ entry }: { entry: DeployHistory }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <>
      <div style={{
        display: 'grid',
        gridTemplateColumns: '80px minmax(0,2fr) minmax(0,1.5fr) 80px 140px 100px 70px 40px',
        padding: '0 16px', minHeight: 44, alignItems: 'center',
        borderBottom: '1px solid var(--border)', transition: 'background 0.12s',
        cursor: 'pointer',
      }}
        onClick={() => setExpanded(e => !e)}
        onMouseEnter={e => (e.currentTarget.style.background = 'var(--muted)')}
        onMouseLeave={e => (e.currentTarget.style.background = '')}>
        <TypeBadge entry={entry} />
        <FilePathCell entry={entry} />
        <ImageNameCell entry={entry} />
        <span className="text-xs font-mono text-foreground/45 truncate pr-2">{entry.serviceName ?? <span style={{ opacity: 0.3 }}>—</span>}</span>
        <span className="text-xs font-mono text-foreground/45 truncate pr-2">{entry.executedBy}</span>
        <span className="text-xs font-mono text-foreground/40">{fmtTime(entry.executedAt)}</span>
        <div>
          {entry.success
            ? <span className="text-xs font-mono px-2 py-0.5 rounded-md" style={{ background: 'rgba(52,211,153,0.1)', border: '1px solid rgba(52,211,153,0.2)', color: '#34d399' }}>✓ ok</span>
            : <span className="text-xs font-mono px-2 py-0.5 rounded-md" style={{ background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.2)', color: '#f87171' }}>✗ {entry.exitCode}</span>
          }
        </div>
        <div className="flex justify-center">
          {expanded
            ? <ChevronDown size={12} className="text-foreground/30" />
            : <ChevronRight size={12} className="text-foreground/30" />}
        </div>
      </div>
      {expanded && <ExpandedRow entry={entry} />}
    </>
  );
}

export default function DeployHistoryTable({ serverId }: Props) {
  const { data: history = [], isLoading, error } = useQuery({
    queryKey: ['deploy-history', serverId],
    queryFn: () => getDeployHistory(serverId),
    enabled: !!serverId,
  });

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden rounded-xl mt-4" style={{ border: '1px solid var(--border)', background: 'var(--card)' }}>
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }} className="shrink-0">
        <span className="text-xs font-mono font-semibold text-foreground/65 uppercase tracking-[0.12em]">Deploy History</span>
      </div>

      {/* Header */}
      <div className="shrink-0" style={{
        display: 'grid',
        gridTemplateColumns: '80px minmax(0,2fr) minmax(0,1.5fr) 80px 140px 100px 70px 40px',
        padding: '0 16px', height: 32, alignItems: 'center',
        borderBottom: '1px solid var(--border)',
        background: 'color-mix(in srgb, var(--foreground) 2%, transparent)',
      }}>
        {['Type', 'File / Container', 'Image Name', 'Service', 'By', 'Time', 'Status', ''].map((h, i) => (
          <span key={i} className="text-xs font-mono uppercase tracking-[0.18em] text-foreground/28">{h}</span>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {isLoading && (
          <div className="flex items-center justify-center h-16">
            <Loader2 size={16} className="animate-spin text-foreground/30" />
          </div>
        )}
        {error && (
          <div className="m-3 p-2 rounded text-xs font-mono" style={{ background: 'rgba(248,113,113,0.08)', color: '#f87171' }}>
            {(error as any)?.message ?? 'Failed to load history'}
          </div>
        )}
        {!isLoading && history.length === 0 && !error && (
          <div className="flex items-center justify-center h-16 text-xs font-mono text-foreground/30">No deploys yet</div>
        )}
        {history.map(entry => <HistoryRow key={entry.id} entry={entry} />)}
      </div>
    </div>
  );
}
