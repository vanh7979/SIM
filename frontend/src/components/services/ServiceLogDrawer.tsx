import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  X,
  RefreshCw,
  Copy,
  Download,
  FileText,
  CheckCircle2,
} from "lucide-react";
import { servicesApi } from "@/api/services";
import type { Service } from "@/types";
import "@/styles/containers.css";

interface Props {
  serverId: string;
  service: Service;
  onClose: () => void;
}

export default function ServiceLogDrawer({
  serverId,
  service,
  onClose,
}: Props) {
  const [tail, setTail] = useState(50);
  const [copied, setCopied] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const {
    data: rawLogs = "",
    isFetching,
    refetch,
  } = useQuery<string>({
    queryKey: ["service-logs", serverId, service.name, tail],
    queryFn: () => servicesApi.getLogs(serverId, service.name, tail),
    refetchInterval: 5_000,
    enabled: !!serverId && !!service.name,
  });

  const staticLines = rawLogs.split("\n").filter(Boolean);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [rawLogs]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(staticLines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExport = () => {
    const blob = new Blob([staticLines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${service.name}.log`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="drawer-overlay" onClick={onClose} />
      <div className="drawer-panel">
        {/* Title */}
        <div className="flex items-center gap-3 px-4 py-3 border-b flex-shrink-0" style={{ borderColor: 'var(--border)', background: 'var(--card)' }}>
          <FileText size={14} style={{ color: 'var(--ws-accent)', flexShrink: 0 }} />
          <span className="flex-1 text-sm font-mono font-semibold truncate text-foreground/85">
            {service.name}
          </span>
          <button
            type="button"
            className="action-btn"
            onClick={onClose}
            title="Close"
          >
            <X size={13} />
          </button>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2 px-4 py-2.5 border-b flex-shrink-0" style={{ borderColor: 'var(--border)', background: 'var(--card)' }}>
          <span className="text-xs font-mono text-foreground/30">tail</span>
          <input
            type="number"
            value={tail}
            min={10}
            max={500}
            title="Tail lines"
            placeholder="50"
            onChange={(e) => setTail(Number(e.target.value))}
            className="w-16 h-7 px-2 text-center text-xs font-mono rounded-md outline-none"
            style={{ background: 'color-mix(in srgb, var(--foreground) 5%, transparent)', border: '1px solid var(--border)', color: 'color-mix(in srgb, var(--foreground) 70%, transparent)' }}
          />
          <span className="text-xs font-mono text-foreground/20">lines</span>

          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              className="action-btn"
              onClick={() => refetch()}
              title="Refresh"
            >
              <RefreshCw
                size={11}
                className={isFetching ? "animate-spin" : ""}
              />
            </button>
            <button
              type="button"
              className="action-btn"
              onClick={handleCopy}
              title="Copy all"
            >
              {copied ? (
                <CheckCircle2 size={11} className="text-[#34d399]" />
              ) : (
                <Copy size={11} />
              )}
            </button>
            <button
              type="button"
              className="action-btn"
              onClick={handleExport}
              title={`Export ${service.name}.log`}
            >
              <Download size={11} />
            </button>
          </div>
        </div>

        {/* Log body */}
        <div className="flex-1 overflow-y-auto px-4 py-3" style={{ background: 'var(--ws-bg-editor)' }}>
          {staticLines.length === 0 ? (
            <p className="text-sm font-mono text-foreground/20">
              No logs available.
            </p>
          ) : (
            staticLines.map((line, i) => (
              <div key={i} className="log-line">
                <span className="log-num">{i + 1}</span>
                <span className="log-text">{line}</span>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t flex-shrink-0 flex items-center gap-3" style={{ borderColor: 'var(--border)', background: 'var(--card)' }}>
          <span className="text-xs font-mono text-foreground/20">
            {staticLines.length} lines · polling every 5s
          </span>
          {isFetching && (
            <span className="text-xs font-mono" style={{ color: 'var(--ws-accent)' }}>
              ● refreshing
            </span>
          )}
        </div>
      </div>
    </>
  );
}
