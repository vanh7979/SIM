import { useState } from 'react';
import { Loader2, Thermometer, Zap, MemoryStick, Activity } from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { useGpuRealtime, useGpuDailyReport } from '@/hooks/useReports';
import { useUiStore, resolveTheme } from '@/store/uiStore';
import type { GpuCardDto } from '@/types/api.types';

const RANGES = ['5m', '15m', '30m', '1h', '6h', '24h', '7d', '14d'] as const;
type Range = (typeof RANGES)[number];

const RANGE_LABELS: Record<Range, string> = {
  '5m': 'Last 5 min', '15m': 'Last 15 min', '30m': 'Last 30 min',
  '1h': 'Last 1 hour', '6h': 'Last 6 hours', '24h': 'Last 24 hours',
  '7d': 'Last 7 days', '14d': 'Last 14 days',
};

const CONTAINER_COLORS = [
  '#a78bfa', '#38bdf8', '#fb923c', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#6366f1',
];

const _colorMap = new Map<string, string>();
function containerColor(name: string): string {
  if (!_colorMap.has(name)) _colorMap.set(name, CONTAINER_COLORS[_colorMap.size % CONTAINER_COLORS.length]);
  return _colorMap.get(name)!;
}

function useIsDark() {
  const theme = useUiStore((s) => s.theme);
  return resolveTheme(theme) === 'dark';
}

function tempColor(temp: number): string {
  if (temp >= 85) return '#ef4444';
  if (temp >= 70) return '#f59e0b';
  return '#10b981';
}

function formatMb(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb.toFixed(0)} MB`;
}

/* ─── GPU Cards (realtime) ─── */

function GpuOverviewCards({ gpus }: { gpus: GpuCardDto[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {gpus.map((g) => {
        const vramPct = g.memoryTotalMb > 0 ? (g.memoryUsedMb / g.memoryTotalMb) * 100 : 0;
        const powerPct = g.powerLimitWatts > 0 ? (g.powerDrawWatts / g.powerLimitWatts) * 100 : 0;
        return (
          <div key={g.gpuIndex} className="rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-foreground/40">GPU {g.gpuIndex}</span>
              <span className="text-xs font-mono text-foreground/60 truncate">{g.gpuName}</span>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="flex items-center gap-1.5 text-xs text-foreground/50"><Activity size={12} /> Utilization</span>
                <span className="text-sm font-mono font-semibold text-[#10b981]">{g.utilizationPercent.toFixed(1)}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-foreground/[8%] overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(g.utilizationPercent, 100)}%`, background: '#10b981' }} />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="flex items-center gap-1.5 text-xs text-foreground/50"><MemoryStick size={12} /> VRAM</span>
                <span className="text-sm font-mono font-semibold text-[#a78bfa]">
                  {formatMb(g.memoryUsedMb)} / {formatMb(g.memoryTotalMb)}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-foreground/[8%] overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(vramPct, 100)}%`, background: '#a78bfa' }} />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs text-foreground/50"><Thermometer size={12} /> Temperature</span>
              <span className="text-sm font-mono font-semibold" style={{ color: tempColor(g.temperatureCelsius) }}>
                {g.temperatureCelsius.toFixed(0)}°C
              </span>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="flex items-center gap-1.5 text-xs text-foreground/50"><Zap size={12} /> Power</span>
                <span className="text-sm font-mono font-semibold text-[#ef4444]">
                  {g.powerDrawWatts.toFixed(0)}W / {g.powerLimitWatts.toFixed(0)}W
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-foreground/[8%] overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(powerPct, 100)}%`, background: '#ef4444' }} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ─── Realtime Per-Container Table ─── */

function RealtimeContainerTable({ data }: { data: { containerName: string; gpuMemoryUsedMb: number }[] }) {
  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="px-4 py-2.5 border-b border-border flex items-center gap-2">
        <MemoryStick size={13} className="text-foreground/35" />
        <span className="text-xs font-mono text-foreground/50">VRAM by process (live)</span>
        <span className="text-xs font-mono text-foreground/25 ml-auto">updates every 10s</span>
      </div>
      {data.length === 0 ? (
        <p className="text-xs text-foreground/30 text-center py-6">
          No active GPU processes — data appears when containers are actively using the GPU.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-foreground/40 text-xs font-mono">
                <th className="text-left px-4 py-2 font-medium">Process / Container</th>
                <th className="text-right px-4 py-2 font-medium">VRAM Used</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => {
                const isHost = row.containerName.startsWith('host: ');
                const displayName = isHost ? row.containerName.slice(6) : row.containerName;
                return (
                  <tr key={row.containerName} className="border-b border-border/50 text-xs hover:bg-foreground/[5%] transition-colors">
                    <td className="px-4 py-2 font-mono text-foreground/80 flex items-center gap-2">
                      {displayName}
                      {isHost
                        ? <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-500/10 text-amber-500 border border-amber-500/20">process</span>
                        : <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-sky-500/10 text-sky-400 border border-sky-500/20">container</span>
                      }
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-[#a78bfa]">{formatMb(row.gpuMemoryUsedMb)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function formatBucketDate(iso: string, range: Range): string {
  const d = new Date(iso);
  if (['7d', '14d'].includes(range)) {
    return d.toLocaleDateString([], { month: '2-digit', day: '2-digit' });
  }
  if (range === '24h') {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/* ─── Daily Report Section ─── */

function DailyReportSection({ serverId }: { serverId: string }) {
  const [range, setRange] = useState<Range>('24h');
  const isDark = useIsDark();
  const { data, isLoading } = useGpuDailyReport(serverId, range);

  const containers = data?.containers ?? [];
  const dataPoints = data?.dataPoints ?? [];

  // Build chart data: one row per date bucket, columns per container
  const dateMap = new Map<string, Record<string, string | number>>();
  for (const dp of dataPoints) {
    if (!dateMap.has(dp.date)) dateMap.set(dp.date, { label: formatBucketDate(dp.date, range) });
    dateMap.get(dp.date)![dp.containerName] = dp.avgGpuMemoryMb;
  }
  const chartData: Array<{ label: string; [key: string]: string | number }> = Array.from(dateMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, vals]) => vals as { label: string; [key: string]: string | number });

  const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
  const tickColor = isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.45)';
  const tooltipBg = isDark ? '#1a1a1a' : '#ffffff';
  const tooltipBorder = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)';
  const tooltipColor = isDark ? '#e5e5e5' : '#111111';

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="px-4 py-2.5 border-b border-border flex items-center gap-2">
        <MemoryStick size={13} className="text-foreground/35" />
        <span className="text-xs font-mono text-foreground/50">VRAM history — per process (avg)</span>
        <select
          value={range}
          onChange={(e) => setRange(e.target.value as Range)}
          className="ml-auto px-2 py-0.5 rounded text-xs font-mono bg-card border border-border
            text-foreground/70 hover:text-foreground/90 outline-none cursor-pointer transition-colors"
        >
          {RANGES.map((r) => (
            <option key={r} value={r}>{RANGE_LABELS[r]}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-10">
          <Loader2 size={16} className="animate-spin text-foreground/30" />
        </div>
      ) : chartData.length === 0 ? (
        <p className="text-xs text-foreground/30 text-center py-8">
          No historical GPU data yet — appears after first collection cycle.
        </p>
      ) : (
        <div className="p-4">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={chartData} margin={{ left: 0, right: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickColor }} />
              <YAxis
                tick={{ fontSize: 10, fill: tickColor }}
                tickFormatter={(v) => formatMb(v as number)}
                width={60}
              />
              <Tooltip
                contentStyle={{
                  background: tooltipBg,
                  border: `1px solid ${tooltipBorder}`,
                  borderRadius: 8,
                  fontSize: 11,
                  color: tooltipColor,
                }}
                formatter={(v: unknown) => [formatMb(v as number)]}
              />
              <Legend wrapperStyle={{ fontSize: 11, color: tickColor }} />
              {containers.map((name) => (
                <Line
                  key={name}
                  type="monotone"
                  dataKey={name}
                  stroke={containerColor(name)}
                  dot={false}
                  strokeWidth={1.5}
                  name={name}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>

          {/* Summary table */}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-xs font-mono">
              <thead>
                <tr className="border-b border-border text-foreground/40">
                  <th className="text-left py-1.5 pr-4 font-medium">Date</th>
                  {containers.map((c) => {
                    const isHost = c.startsWith('host:');
                    const label = isHost ? c.slice(5) : c;
                    return (
                      <th key={c} className="text-right py-1.5 px-2 font-medium">
                        <span className="flex items-center justify-end gap-1">
                          {label}
                          {isHost
                            ? <span className="px-1 py-0 rounded text-[9px] bg-amber-500/10 text-amber-500 border border-amber-500/20">proc</span>
                            : <span className="px-1 py-0 rounded text-[9px] bg-sky-500/10 text-sky-400 border border-sky-500/20">ctr</span>
                          }
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {chartData.map((row) => (
                  <tr key={row.label} className="border-b border-border/30 hover:bg-foreground/[3%]">
                    <td className="py-1.5 pr-4 text-foreground/50">{row.label}</td>
                    {containers.map((c) => (
                      <td key={c} className="py-1.5 px-2 text-right text-[#a78bfa]">
                        {row[c] != null ? formatMb(row[c] as number) : '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Main Component ─── */

export default function GpuTab({ serverId }: { serverId: string }) {
  const { data: realtime, isLoading } = useGpuRealtime(serverId);

  const gpuCards = realtime?.gpuCards ?? [];
  const containerUsage = realtime?.containerUsage ?? [];

  return (
    <div className="p-5 space-y-5 overflow-y-auto h-full">
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 size={18} className="animate-spin text-foreground/30" />
        </div>
      ) : (
        <>
          {gpuCards.length === 0 ? (
            <p className="text-xs text-foreground/30 text-center py-8">
              No GPU data yet — appears after the first collection cycle (~5 min).
            </p>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
              <div className="space-y-5">
                <GpuOverviewCards gpus={gpuCards} />
                <RealtimeContainerTable data={containerUsage} />
              </div>
              <DailyReportSection serverId={serverId} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
