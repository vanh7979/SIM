import { useState, useEffect, useRef } from 'react';
import { X, RefreshCw, Copy, Download, FileText } from 'lucide-react';
import { useContainerLogs } from '@/hooks/useContainers';
import type { ContainerDto } from '@/types/api.types';
import { toast } from '@/store/toastStore';

interface Props {
  serverId: string;
  container: ContainerDto;
  onClose: () => void;
}

export default function ContainerLogDrawer({ serverId, container, onClose }: Props) {
  const [tail,  setTail]  = useState(50);
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: rawLogs = '', isFetching, refetch } = useContainerLogs(
    { serverId, containerId: container.id, tail }, true
  );

  const lines = rawLogs.split('\n').filter(Boolean);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [rawLogs]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawLogs);
      toast.success('Copied to clipboard');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = rawLogs;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      toast.success('Copied to clipboard');
    }
  };

  const handleExport = () => {
    const blob = new Blob([rawLogs], { type: 'text/plain' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `${container.name}.log`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="drawer-overlay" onClick={onClose} />
      <div className="drawer-panel">
        <div className="flex items-center gap-3 px-4 py-3 border-b flex-shrink-0"
          style={{ borderColor: 'var(--border)', background: 'var(--card)' }}>
          <FileText size={14} style={{ color: 'var(--ws-accent)', flexShrink: 0 }} />
          <span className="text-sm font-mono font-semibold truncate text-foreground/85" style={{ flex: 1 }}>{container.name}</span>
          <button className="action-btn" onClick={onClose}><X size={13} /></button>
        </div>

        <div className="flex items-center gap-2 px-4 py-2.5 border-b flex-shrink-0"
          style={{ borderColor: 'var(--border)', background: 'var(--card)' }}>
          <span className="text-xs font-mono text-foreground/30">tail</span>
          <input type="number" value={tail} min={10} max={500}
            onChange={e => setTail(Number(e.target.value))}
            className="w-16 h-7 px-2 text-center text-xs font-mono rounded-md outline-none"
            style={{ background: 'color-mix(in srgb, var(--foreground) 5%, transparent)', border: '1px solid var(--border)', color: 'color-mix(in srgb, var(--foreground) 70%, transparent)' }} />
          <span className="text-xs font-mono text-foreground/20">lines</span>
          <div className="flex items-center gap-1.5 ml-auto">
            <button className="action-btn" onClick={() => refetch()} title="Refresh">
              <RefreshCw size={11} style={{ animation: isFetching ? 'spin 1s linear infinite' : 'none' }} />
            </button>
            <button className="action-btn" onClick={handleCopy} title="Copy all">
              <Copy size={11} />
            </button>
            <button className="action-btn" onClick={handleExport} title={`Export ${container.name}.log`}>
              <Download size={11} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3" style={{ background: 'var(--ws-bg-editor)' }}>
          {lines.length === 0
            ? <p className="text-xs font-mono text-foreground/20">No logs available.</p>
            : lines.map((line, i) => (
                <div key={i} className="log-line">
                  <span className="log-num">{i + 1}</span>
                  <span className="log-text">{line}</span>
                </div>
              ))}
          <div ref={bottomRef} />
        </div>

        <div className="px-4 py-2.5 border-t flex-shrink-0 flex items-center gap-3"
          style={{ borderColor: 'var(--border)', background: 'var(--card)' }}>
          <span className="text-xs font-mono text-foreground/20">
            {lines.length} lines · polling every 5s
          </span>
          {isFetching && <span className="text-xs font-mono" style={{ color: 'var(--ws-accent)' }}>● live</span>}
        </div>
      </div>
    </>
  );
}
