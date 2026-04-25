import { useState } from "react";
import {
  Play,
  Square,
  RotateCcw,
  FileText,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import type { Service } from "@/types";

type Filter = "all" | "active" | "inactive";
type ServiceAction = "start" | "stop" | "restart";

const STATUS_CFG: Record<
  string,
  { bg: string; border: string; text: string; dot: string; pulse: boolean }
> = {
  active: {
    bg: "rgba(52,211,153,0.1)",
    border: "rgba(52,211,153,0.2)",
    text: "#34d399",
    dot: "#34d399",
    pulse: true,
  },
  activating: {
    bg: "rgba(251,191,36,0.1)",
    border: "rgba(251,191,36,0.2)",
    text: "#fbbf24",
    dot: "#fbbf24",
    pulse: true,
  },
  failed: {
    bg: "rgba(248,113,113,0.1)",
    border: "rgba(248,113,113,0.2)",
    text: "#f87171",
    dot: "#f87171",
    pulse: false,
  },
  inactive: {
    bg: "rgba(148,163,184,0.08)",
    border: "rgba(148,163,184,0.15)",
    text: "rgba(148,163,184,0.7)",
    dot: "rgba(148,163,184,0.4)",
    pulse: false,
  },
};

const GRID = {
  display: "grid",
  gridTemplateColumns: "minmax(0,2fr) 110px 80px 80px minmax(0,2fr) 126px 90px",
};
const COL = "text-xs font-mono uppercase tracking-[0.18em]";

interface Props {
  services: Service[];
  isFetching: boolean;
  filter: Filter;
  pendingMap: Record<string, ServiceAction | null>;
  onFilter: (f: Filter) => void;
  onRefresh: () => void;
  onAction: (name: string, action: ServiceAction) => void;
  onViewLogs: (s: Service) => void;
}

const FILTER_TABS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "inactive", label: "Inactive" },
];

export default function ServiceTable({
  services,
  isFetching,
  filter,
  pendingMap,
  onFilter,
  onRefresh,
  onAction,
  onViewLogs,
}: Props) {
  const [search, setSearch] = useState("");

  const visible = services.filter((s) => {
    const matchFilter =
      filter === "active"
        ? s.active === "active" || s.active === "activating"
        : filter === "inactive"
        ? s.active === "inactive" || s.active === "failed"
        : true;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q);
    return matchFilter && matchSearch;
  });

  return (
    <div
      className="flex flex-col flex-1 min-h-0 rounded-xl overflow-hidden"
      style={{
        border: "1px solid var(--border)",
        background: "var(--card)",
      }}
    >
      {/* Toolbar */}
      <div
        className="flex items-center gap-3 px-4 py-3 border-b flex-shrink-0 flex-wrap"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="filter-tabs">
          {FILTER_TABS.map((t) => (
            <button
              key={t.key}
              className={`filter-tab ${filter === t.key ? "active" : ""}`}
              onClick={() => onFilter(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Search input */}
        <div className="relative flex items-center flex-1 min-w-[140px] max-w-xs">
          <Search
            size={12}
            className="absolute left-2.5 pointer-events-none"
            style={{ color: "color-mix(in srgb, var(--foreground) 30%, transparent)" }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search services..."
            className="w-full pl-7 pr-3 py-1.5 rounded-lg text-xs font-mono
              bg-transparent border outline-none transition-colors"
            style={{
              borderColor: "var(--border)",
              color: "color-mix(in srgb, var(--foreground) 75%, transparent)",
            }}
          />
        </div>

        <button
          className="action-btn"
          onClick={onRefresh}
          title="Refresh"
          style={{ marginLeft: "auto" }}
        >
          <RefreshCw
            size={12}
            style={{
              animation: isFetching ? "spin 1s linear infinite" : "none",
            }}
          />
        </button>
      </div>

      {/* Header */}
      <div
        style={{
          ...GRID,
          padding: "0 16px",
          height: 36,
          alignItems: "center",
          borderBottom: "1px solid var(--border)",
          background: "color-mix(in srgb, var(--foreground) 2%, transparent)",
        }}
      >
        {[
          "Name",
          "Status",
          "Load",
          "Active",
          "Description",
          "Actions",
          "Logs",
        ].map((h) => (
          <span
            key={h}
            className={COL}
            style={{ color: "color-mix(in srgb, var(--foreground) 28%, transparent)" }}
          >
            {h}
          </span>
        ))}
      </div>

      {/* Rows */}
      <div className="flex-1 overflow-y-auto">
        {visible.length === 0 ? (
          <div
            className="flex items-center justify-center h-24 text-sm font-mono"
            style={{ color: "color-mix(in srgb, var(--foreground) 28%, transparent)" }}
          >
            {search ? `No results for "${search}"` : "No services found"}
          </div>
        ) : (
          visible.map((s) => {
            const cfg = STATUS_CFG[s.active] ?? STATUS_CFG.inactive;
            const isRunning = s.active === "active";
            const isBusy = !!pendingMap[s.name];
            const pending = pendingMap[s.name] ?? null;

            const Btn = ({
              action,
              icon,
              title,
            }: {
              action: ServiceAction;
              icon: React.ReactNode;
              title: string;
            }) => {
              const disabled =
                isBusy ||
                (action === "start" && isRunning) ||
                (action === "stop" && !isRunning) ||
                (action === "restart" && !isRunning);
              return (
                <button
                  className={`action-btn ${action === "stop" ? "danger" : ""}`}
                  disabled={disabled}
                  title={title}
                  onClick={() => onAction(s.name, action)}
                >
                  {pending === action ? (
                    <Loader2
                      size={11}
                      style={{ animation: "spin 1s linear infinite" }}
                    />
                  ) : (
                    icon
                  )}
                </button>
              );
            };

            return (
              <div
                key={s.name}
                style={{
                  ...GRID,
                  padding: "0 16px",
                  height: 36,
                  alignItems: "center",
                  borderBottom: "1px solid color-mix(in srgb, var(--foreground) 5%, transparent)",
                  transition: "background 0.12s",
                  opacity: isBusy ? 0.5 : 1,
                  pointerEvents: isBusy ? "none" : "auto",
                }}
                onMouseOver={(e) =>
                  ((e.currentTarget as HTMLElement).style.background =
                    "color-mix(in srgb, var(--foreground) 3%, transparent)")
                }
                onMouseOut={(e) =>
                  ((e.currentTarget as HTMLElement).style.background =
                    "transparent")
                }
              >
                <span
                  className="text-sm font-mono truncate pr-2"
                  style={{ color: "color-mix(in srgb, var(--foreground) 85%, transparent)" }}
                >
                  {s.name}
                </span>

                <div>
                  <div
                    className="status-badge"
                    style={{
                      background: cfg.bg,
                      borderColor: cfg.border,
                      color: cfg.text,
                    }}
                  >
                    <span
                      className={`status-dot ${cfg.pulse ? "pulse" : ""}`}
                      style={{ background: cfg.dot }}
                    />
                    {s.active}
                  </div>
                </div>

                <span
                  className="text-sm font-mono truncate"
                  style={{ color: "color-mix(in srgb, var(--foreground) 40%, transparent)" }}
                >
                  {s.load}
                </span>
                <span
                  className="text-sm font-mono truncate"
                  style={{ color: "color-mix(in srgb, var(--foreground) 40%, transparent)" }}
                >
                  {s.status}
                </span>
                <span
                  className="text-sm font-mono truncate pr-2"
                  style={{ color: "color-mix(in srgb, var(--foreground) 55%, transparent)" }}
                >
                  {s.description}
                </span>

                <div className="flex items-center gap-1.5">
                  <Btn action="start"   title="Start"   icon={<Play     size={11} />} />
                  <Btn action="stop"    title="Stop"    icon={<Square   size={11} />} />
                  <Btn action="restart" title="Restart" icon={<RotateCcw size={11} />} />
                </div>

                <div className="flex items-center">
                  <button
                    onClick={() => onViewLogs(s)}
                    title="View logs"
                    className="action-btn flex items-center gap-1.5 px-2 w-auto"
                    style={{ color: "color-mix(in srgb, var(--foreground) 40%, transparent)" }}
                    onMouseOver={(e) =>
                      ((e.currentTarget as HTMLElement).style.color =
                        "color-mix(in srgb, var(--foreground) 80%, transparent)")
                    }
                    onMouseOut={(e) =>
                      ((e.currentTarget as HTMLElement).style.color =
                        "color-mix(in srgb, var(--foreground) 40%, transparent)")
                    }
                  >
                    <FileText size={12} />
                    <span className="text-xs font-mono">Logs</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
