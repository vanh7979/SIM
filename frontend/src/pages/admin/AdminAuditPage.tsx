import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Zap,
  X,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { auditLogsApi } from "@/api/auditLogs";
import type { AuditLogsFilter, AuditLogDto } from "@/api/auditLogs";
import { useAuditHub } from "@/hooks/useAuditHub";
import type { HubStatus } from "@/hooks/useAuditHub";
import "@/styles/servers.css";

const PAGE_SIZE = 20;

const CATEGORIES = [
  "",
  "AUTH",
  "USER",
  "SERVER",
  "CONTAINER",
  "SERVICE",
  "FILE",
  "TERMINAL",
  "ALERT",
];

const CATEGORY_LABELS: Record<string, string> = {
  AUTH: "Auth",
  USER: "User",
  SERVER: "Server",
  CONTAINER: "Container",
  SERVICE: "Service",
  FILE: "File",
  TERMINAL: "Terminal",
  ALERT: "Alert",
};

const STATUS_CLS: Record<string, string> = {
  success: "bg-[#34d399]/10 text-[#34d399] border-[#34d399]/20",
  failed: "bg-[#f87171]/10 text-[#f87171] border-[#f87171]/20",
};

const HUB_CLS: Record<HubStatus, string> = {
  connecting: "text-amber-400",
  connected: "text-[#34d399]",
  disconnected: "text-foreground/30",
  error: "text-red-400",
};
const HUB_LABEL: Record<HubStatus, string> = {
  connecting: "Connecting...",
  connected: "● Live",
  disconnected: "Disconnected",
  error: "Hub error",
};

function fmtTime(iso: string) {
  try {
    return new Date(iso).toLocaleString("vi-VN", {
      dateStyle: "short",
      timeStyle: "medium",
    });
  } catch {
    return iso;
  }
}

/* ── Rich metadata renderer ──────────────────────────────────────────────── */
function MetaDetail({ log }: { log: AuditLogDto }) {
  const { action, metadata, category } = log;
  if (!metadata) return <span className="text-sm font-mono text-foreground/15">—</span>;

  try {
    const m = JSON.parse(metadata) as Record<string, unknown>;
    const cat = category?.toUpperCase();
    const act = action?.toUpperCase();

    /* ── ALERT / RECOVERY ─── */
    if (cat === "ALERT" || act.includes("ALERT") || act.includes("RECOVERY")) {
      const metric =
        typeof m.metric === "string" ? m.metric.toUpperCase() : null;
      const isRecovery = act.includes("RECOVERY") || act.includes("RECOVER");

      /* SERVICE down/recovered */
      if (metric === "SERVICE") {
        const serviceName = typeof m.service === "string" ? m.service : null;
        const downDuration =
          typeof m.downDuration === "string" ? m.downDuration : null;
        return (
          <span className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase border shrink-0
              ${isRecovery ? "bg-[#34d399]/10 border-[#34d399]/20 text-[#34d399]" : "bg-red-500/10 border-red-500/20 text-red-400"}`}
            >
              SERVICE
            </span>
            {serviceName && (
              <span className={`text-sm font-mono shrink-0 ${isRecovery ? "text-[#34d399]/80" : "text-red-400/80"}`}>
                {serviceName}
              </span>
            )}
            {downDuration && !isRecovery && (
              <span className="text-xs font-mono text-foreground/35 shrink-0">
                · down {downDuration}
              </span>
            )}
            {isRecovery && (
              <span className="text-xs font-mono text-[#34d399]/60 shrink-0">
                recovered
              </span>
            )}
          </span>
        );
      }

      /* CPU / MEM / other numeric alerts */
      const value =
        typeof m.value === "number"
          ? m.value
          : typeof m.value === "string"
            ? parseFloat(m.value)
            : null;
      const duration =
        typeof m.durationSeconds === "number"
          ? m.durationSeconds
          : typeof m.durationSeconds === "string"
            ? parseInt(m.durationSeconds)
            : typeof m.duration === "string"
              ? m.duration
              : null;

      return (
        <span className="flex items-center gap-1.5 flex-wrap">
          {metric && (
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase border shrink-0
              ${isRecovery ? "bg-[#34d399]/10 border-[#34d399]/20 text-[#34d399]" : "bg-amber-400/10 border-amber-400/20 text-amber-400"}`}
            >
              {metric}
            </span>
          )}
          {value !== null && !isNaN(value as number) && (
            <span
              className={`text-sm font-mono shrink-0 ${isRecovery ? "text-[#34d399]/80" : "text-foreground/70"}`}
            >
              {(value as number).toFixed(1)}%
            </span>
          )}
          {duration !== null && duration !== undefined && (
            <span className="text-xs font-mono text-foreground/35 shrink-0">
              · {typeof duration === "number" ? `${duration}s` : duration}
            </span>
          )}
          {isRecovery && (
            <span className="text-xs font-mono text-[#34d399]/60 shrink-0">
              recovered
            </span>
          )}
        </span>
      );
    }

    /* ── TERMINAL: show command ─── */
    if (cat === "TERMINAL" || act.includes("TERMINAL")) {
      const cmd = m.command ?? m.input ?? m.cmd ?? m.text;
      if (typeof cmd === "string") {
        return (
          <span
            className="text-sm font-mono text-[#00ffb2]/55 truncate"
            title={cmd}
          >
            $ {cmd}
          </span>
        );
      }
    }

    /* ── FILE: show path ─── */
    const path = m.path ?? m.filePath ?? m.file;
    if (typeof path === "string") {
      return (
        <span
          className="text-sm font-mono text-foreground/45 truncate"
          title={path}
        >
          {path}
        </span>
      );
    }

    /* ── CONTAINER / SERVICE: show name ─── */
    const name =
      m.containerName ?? m.serviceName ?? m.name ?? m.resourceName;
    if (typeof name === "string") {
      return (
        <span
          className="text-sm font-mono text-foreground/45 truncate"
          title={name}
        >
          {name}
        </span>
      );
    }

    /* ── Fallback: first string value ─── */
    const first = Object.values(m).find(
      (v): v is string => typeof v === "string",
    );
    if (first) {
      const display = first.length > 80 ? first.slice(0, 80) + "…" : first;
      return (
        <span
          className="text-sm font-mono text-foreground/45 truncate"
          title={first}
        >
          {display}
        </span>
      );
    }

    return <span className="text-sm font-mono text-foreground/15">—</span>;
  } catch {
    const text =
      metadata.length > 80 ? metadata.slice(0, 80) + "…" : metadata;
    return (
      <span
        className="text-sm font-mono text-foreground/45 truncate"
        title={metadata}
      >
        {text}
      </span>
    );
  }
}

/* ── Detail Modal ────────────────────────────────────────────────────────── */
function AuditDetailModal({ log, onClose }: { log: AuditLogDto; onClose: () => void }) {
  let parsed: Record<string, unknown> | null = null;
  try {
    if (log.metadata) parsed = JSON.parse(log.metadata) as Record<string, unknown>;
  } catch { /* ignore */ }

  const isServiceDown =
    log.category === "ALERT" &&
    log.action === "ALERT_SENT" &&
    parsed?.metric === "SERVICE";

  const isServiceRecovered =
    log.category === "ALERT" &&
    log.action === "ALERT_RECOVERED" &&
    parsed?.metric === "SERVICE";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-2xl bg-card border border-border shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              {isServiceDown && (
                <AlertTriangle size={16} className="text-red-400 shrink-0" />
              )}
              {isServiceRecovered && (
                <CheckCircle2 size={16} className="text-[#34d399] shrink-0" />
              )}
              <span className="text-base font-semibold text-foreground/90 font-mono">
                {log.action}
              </span>
            </div>
            <span className="text-xs font-mono text-foreground/30">
              {fmtTime(log.timestamp)}
              {log.serverName && ` · ${log.serverName}`}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            className="p-1.5 rounded-lg text-foreground/30 hover:text-foreground/70 hover:bg-foreground/[0.06] transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* Service down highlight */}
        {(isServiceDown || isServiceRecovered) && parsed && (
          <div
            className={`rounded-xl border p-4 mb-4 ${
              isServiceDown
                ? "bg-red-500/5 border-red-500/20"
                : "bg-[#34d399]/5 border-[#34d399]/20"
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isServiceDown ? "bg-red-400 animate-pulse" : "bg-[#34d399]"
                }`}
              />
              <div>
                <p className={`text-sm font-semibold font-mono ${isServiceDown ? "text-red-400" : "text-[#34d399]"}`}>
                  Service <span className="font-bold">{String(parsed.service ?? "")}</span>{" "}
                  {isServiceDown ? "is down" : "recovered"}
                </p>
                {isServiceDown && !!parsed.downDuration && (
                  <p className="text-xs font-mono text-foreground/40 mt-0.5">
                    Down for {String(parsed.downDuration)}
                  </p>
                )}
                {isServiceDown && Array.isArray(parsed.recipients) && parsed.recipients.length > 0 && (
                  <p className="text-xs font-mono text-foreground/40 mt-0.5">
                    Notified: {(parsed.recipients as string[]).join(", ")}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Info grid */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 mb-4">
          {[
            ["ID",       log.id],
            ["User",     log.username || "system"],
            ["Category", log.category],
            ["Status",   log.status],
            ["Server",   log.serverName ?? "—"],
            ["IP",       log.ipAddress ?? "—"],
            ["Resource", log.resource ?? "—"],
          ].map(([label, value]) => (
            <div key={label}>
              <p className="text-[10px] font-mono uppercase tracking-widest text-foreground/25 mb-0.5">{label}</p>
              <p className="text-sm font-mono text-foreground/70 break-all">{value}</p>
            </div>
          ))}
        </div>

        {/* Raw metadata */}
        {parsed && !isServiceDown && !isServiceRecovered && (
          <>
            <p className="text-[10px] font-mono uppercase tracking-widest text-foreground/25 mb-1.5">Metadata</p>
            <pre className="text-xs font-mono text-foreground/50 bg-muted rounded-lg p-3 overflow-x-auto whitespace-pre-wrap break-all">
              {JSON.stringify(parsed, null, 2)}
            </pre>
          </>
        )}
        {parsed && (isServiceDown || isServiceRecovered) && (
          <>
            <p className="text-[10px] font-mono uppercase tracking-widest text-foreground/25 mb-1.5">Raw metadata</p>
            <pre className="text-xs font-mono text-foreground/40 bg-muted rounded-lg p-3 overflow-x-auto whitespace-pre-wrap break-all">
              {JSON.stringify(parsed, null, 2)}
            </pre>
          </>
        )}
      </div>
    </div>
  );
}

/* ── Page ────────────────────────────────────────────────────────────────── */
export default function AdminAuditPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [selectedLog, setSelectedLog] = useState<AuditLogDto | null>(null);

  const filter: AuditLogsFilter = {
    page,
    pageSize: PAGE_SIZE,
    ...(search   ? { search }   : {}),
    ...(category ? { category } : {}),
    ...(status   ? { status }   : {}),
  };

  const { data, isFetching, refetch } = useQuery({
    queryKey: ["audit-logs", filter],
    queryFn: () => auditLogsApi.getLogs(filter),
    placeholderData: (prev) => prev,
  });

  const { newLogs, hubStatus, clearNew } = useAuditHub();

  const items = data?.items ?? [];
  const totalPages = data?.totalPages ?? 1;

  const existingIds = new Set(items.map((i) => i.id));
  const freshLogs = newLogs.filter((l) => !existingIds.has(l.id));
  const allItems = page === 1 ? [...freshLogs, ...items] : items;

  const applyFilter = (patch: Partial<AuditLogsFilter>) => {
    setPage(1);
    clearNew();
    if ("search"   in patch) setSearch((patch.search as string) ?? "");
    if ("category" in patch) setCategory((patch.category as string) ?? "");
    if ("status"   in patch) setStatus((patch.status as string) ?? "");
  };

  return (
    <>
    {selectedLog && (
      <AuditDetailModal log={selectedLog} onClose={() => setSelectedLog(null)} />
    )}
    <div className="flex-1 overflow-y-auto bg-background px-8 py-10">
      <div className="servers-bg-grid" />
      <div className="relative">
        <p className="text-xs font-mono uppercase tracking-[0.2em] text-foreground/25 mb-2">
          Admin
        </p>
        <div className="flex items-end justify-between mb-6">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-foreground/90">Audit Log</h1>
            <span
              className={`flex items-center gap-1 text-xs font-mono ${HUB_CLS[hubStatus]}`}
            >
              <Zap size={10} />
              {HUB_LABEL[hubStatus]}
            </span>
            {freshLogs.length > 0 && (
              <span className="text-xs font-mono px-1.5 py-0.5 rounded-full bg-[#00ffb2]/10 border border-[#00ffb2]/20 text-[#00ffb2]">
                +{freshLogs.length} new
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              refetch();
              clearNew();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-mono text-foreground/40 border border-border hover:text-foreground/70 hover:border-foreground/[0.15] transition-colors"
          >
            <RefreshCw size={12} className={isFetching ? "animate-spin" : ""} />{" "}
            Refresh
          </button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 mb-5 flex-wrap">
          <div className="relative">
            <Search
              size={12}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/25 pointer-events-none"
            />
            <input
              type="text"
              value={search}
              placeholder="Search username, action..."
              onChange={(e) => applyFilter({ search: e.target.value })}
              className="pl-8 pr-3 py-1.5 w-52 text-sm font-mono rounded-lg bg-muted border border-border text-foreground/70 placeholder:text-foreground/20 outline-none focus:border-[#00ffb2]/30 transition-colors"
            />
          </div>

          <select
            value={category}
            onChange={(e) => applyFilter({ category: e.target.value })}
            title="Filter by category"
            className="px-3 py-1.5 text-sm font-mono rounded-lg bg-muted border border-border text-foreground/55 outline-none focus:border-[#00ffb2]/30 transition-colors"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c} className="bg-popover">
                {c ? `${c} — ${CATEGORY_LABELS[c] ?? c}` : "All categories"}
              </option>
            ))}
          </select>

          <div className="flex rounded-lg border border-border overflow-hidden">
            {(["", "success", "failed"] as const).map((s) => (
              <button
                type="button"
                key={s}
                onClick={() => applyFilter({ status: s })}
                className={`px-3 py-1.5 text-sm font-mono transition-colors
                  ${status === s ? "bg-foreground/[0.08] text-foreground/80" : "text-foreground/30 hover:text-foreground/55 hover:bg-muted"}`}
              >
                {s || "All"}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="rounded-2xl bg-card border border-border overflow-hidden">
          <div className="h-[2px] bg-gradient-to-r from-transparent via-[#00ffb2]/40 to-transparent" />

          {/* Header row */}
          <div className="grid grid-cols-[80px_150px_120px_160px_90px_76px_110px_1fr] gap-3 px-5 py-2.5 border-b border-border">
            {[
              "ID",
              "Time",
              "User",
              "Action",
              "Category",
              "Status",
              "Server",
              "Details",
            ].map((h) => (
              <span
                key={h}
                className="text-xs font-mono uppercase tracking-[0.18em] text-foreground/25"
              >
                {h}
              </span>
            ))}
          </div>

          {allItems.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-16">
              <ShieldAlert size={28} className="text-foreground/10" />
              <p className="text-sm font-mono text-foreground/20">
                {isFetching ? "Loading..." : "No audit logs found."}
              </p>
            </div>
          ) : (
            allItems.map((log, idx) => {
              const isNew = page === 1 && idx < freshLogs.length;
              return (
                <div
                  key={log.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedLog(log)}
                  onKeyDown={(e) => e.key === "Enter" && setSelectedLog(log)}
                  className={`grid grid-cols-[80px_150px_120px_160px_90px_76px_110px_1fr] gap-3 px-5 py-3 border-b border-border/50 transition-colors last:border-0 items-center cursor-pointer
                    ${isNew ? "bg-[#00ffb2]/[0.03] hover:bg-[#00ffb2]/[0.05]" : "hover:bg-foreground/[0.04]"}`}
                >
                  {/* ID */}
                  <span
                    className="text-[10px] font-mono text-foreground/22 truncate"
                    title={log.id}
                  >
                    {log.id.slice(0, 8)}…
                  </span>

                  {/* Time */}
                  <span
                    className="text-xs font-mono text-foreground/35 truncate"
                    title={log.timestamp}
                  >
                    {isNew && (
                      <span className="inline-block w-1 h-1 rounded-full bg-[#00ffb2] mr-1.5 mb-[1px]" />
                    )}
                    {fmtTime(log.timestamp)}
                  </span>

                  {/* User */}
                  <span className="text-sm font-mono text-foreground/65 truncate">
                    {log.username}
                  </span>

                  {/* Action */}
                  <span
                    className="text-sm font-mono text-foreground/75 truncate"
                    title={log.action}
                  >
                    {log.action}
                  </span>

                  {/* Category */}
                  <span className="text-xs font-mono uppercase tracking-wide text-foreground/38 truncate">
                    {log.category}
                  </span>

                  {/* Status */}
                  <span
                    className={`inline-flex items-center self-center px-1.5 py-0.5 rounded text-xs font-mono uppercase border w-fit ${STATUS_CLS[log.status] ?? "text-foreground/30 border-border"}`}
                  >
                    {log.status}
                  </span>

                  {/* Server */}
                  <span className="text-sm font-mono text-foreground/32 truncate">
                    {log.serverName ?? "—"}
                  </span>

                  {/* Details */}
                  <MetaDetail log={log} />
                </div>
              );
            })
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4">
            <span className="text-sm font-mono text-foreground/25">
              {data?.total ?? 0} entries
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                title="Previous page"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="p-1.5 rounded-lg border border-border text-foreground/40 hover:text-foreground/70 disabled:opacity-30 transition-colors"
              >
                <ChevronLeft size={13} />
              </button>

              <select
                value={page}
                onChange={(e) => setPage(Number(e.target.value))}
                title="Go to page"
                className="px-2 py-1 text-sm font-mono rounded-lg bg-muted border border-border text-foreground/60 outline-none focus:border-[#00ffb2]/30 transition-colors"
              >
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <option key={p} value={p} className="bg-popover">
                    {p} / {totalPages}
                  </option>
                ))}
              </select>

              <button
                type="button"
                title="Next page"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-border text-foreground/40 hover:text-foreground/70 disabled:opacity-30 transition-colors"
              >
                <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
    </>
  );
}
