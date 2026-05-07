import { useState } from 'react';
import { Loader2, Thermometer, Zap, MemoryStick, Activity } from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  AreaChart, Area,
} from 'recharts';
import { useGpuPrometheus, useGpuPrometheusRange, useGpuDailyReport } from '@/hooks/useReports';
import { useUiStore, resolveTheme } from '@/store/uiStore';
import type { GpuCardPrometheusDto, GpuCardRangeDto, GpuTimeSeriesPointDto } from '@/api/reports';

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

/* ─── GPU Cards (realtime from Prometheus - 15s) ─── */

interface GpuCardProps {
  gpus: GpuCardPrometheusDto[];
}

function GpuOverviewCards({ gpus }: GpuCardProps) {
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

/* ─── Prometheus Range Charts ─── */

const GPU_CHART_COLORS = ['#10b981', '#38bdf8', '#fb923c', '#f59e0b'];

const CHART_RANGES = ['15m', '1h', '6h', '24h', '7d', '14d'] as const;
type ChartRange = (typeof CHART_RANGES)[number];
const CHART_RANGE_LABELS: Record<ChartRange, string> = {
  '15m': '15 min', '1h': '1 hour', '6h': '6 hours',
  '24h': '24 hours', '7d': '7 days', '14d': '14 days',
};

interface ChartPoint { label: string; [key: string]: number | string }

function formatTimestamp(ts: number, range: ChartRange): string {
  const d = new Date(ts * 1000);
  if (range === '7d' || range === '14d')
    return d.toLocaleDateString([], { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  if (range === '24h')
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function mergeTimeSeries(
  gpuCards: GpuCardRangeDto[],
  getField: (c: GpuCardRangeDto) => GpuTimeSeriesPointDto[],
  range: ChartRange,
): ChartPoint[] {
  const map = new Map<number, ChartPoint>();
  for (const card of gpuCards) {
    const key = gpuCards.length > 1 ? `GPU ${card.gpuIndex}` : 'value';
    for (const pt of getField(card)) {
      if (!map.has(pt.timestamp)) map.set(pt.timestamp, { label: formatTimestamp(pt.timestamp, range) });
      map.get(pt.timestamp)![key] = pt.value;
    }
  }
  return Array.from(map.entries()).sort(([a], [b]) => a - b).map(([, v]) => v);
}

function PrometheusChartsSection({ serverId }: { serverId: string }) {
  const [range, setRange] = useState<ChartRange>('1h');
  const isDark = useIsDark();
  const { data, isLoading } = useGpuPrometheusRange(serverId, range);

  const gpuCards = data?.gpuCards ?? [];
  const gpuKeys = gpuCards.length > 1 ? gpuCards.map((g) => `GPU ${g.gpuIndex}`) : ['value'];

  const gridColor   = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
  const tickColor   = isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.45)';
  const tooltipBg   = isDark ? '#1a1a1a' : '#ffffff';
  const tooltipBorder = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)';
  const tooltipColor  = isDark ? '#e5e5e5' : '#111111';
  const tooltipStyle = { background: tooltipBg, border: `1px solid ${tooltipBorder}`, borderRadius: 8, fontSize: 11, color: tooltipColor };

  const charts: {
    label: string; icon: React.ReactNode; color: string;
    data: ChartPoint[]; unit: string; formatter: (v: number) => string;
  }[] = [
    {
      label: 'Utilization', icon: <Activity size={12} />, color: '#10b981',
      data: mergeTimeSeries(gpuCards, (c) => c.utilization, range),
      unit: '%', formatter: (v) => `${v.toFixed(1)}%`,
    },
    {
      label: 'VRAM', icon: <MemoryStick size={12} />, color: '#a78bfa',
      data: mergeTimeSeries(gpuCards, (c) => c.memoryUsedMb.map((p) => ({ ...p, value: p.value / 1024 })), range),
      unit: 'GB', formatter: (v) => `${v.toFixed(2)} GB`,
    },
    {
      label: 'Temperature', icon: <Thermometer size={12} />, color: '#f59e0b',
      data: mergeTimeSeries(gpuCards, (c) => c.temperatureCelsius, range),
      unit: '°C', formatter: (v) => `${v.toFixed(0)}°C`,
    },
    {
      label: 'Power', icon: <Zap size={12} />, color: '#ef4444',
      data: mergeTimeSeries(gpuCards, (c) => c.powerDrawWatts, range),
      unit: 'W', formatter: (v) => `${v.toFixed(0)}W`,
    },
  ];

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="px-4 py-2.5 border-b border-border flex items-center gap-2">
        <Activity size={13} className="text-foreground/35" />
        <span className="text-xs font-mono text-foreground/50">GPU metrics — Prometheus</span>
        <div className="ml-auto flex items-center gap-1">
          {CHART_RANGES.map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors ${
                range === r
                  ? 'bg-foreground/10 text-foreground/80'
                  : 'text-foreground/35 hover:text-foreground/60'
              }`}
            >
              {CHART_RANGE_LABELS[r]}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={16} className="animate-spin text-foreground/30" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-border">
          {charts.map((chart, ci) => (
            <div key={chart.label} className="bg-card p-4">
              <div className="flex items-center gap-1.5 mb-3">
                <span className="text-foreground/35">{chart.icon}</span>
                <span className="text-xs font-mono text-foreground/50">{chart.label}</span>
              </div>
              {chart.data.length < 2 ? (
                <div className="flex items-center justify-center h-[140px] text-xs text-foreground/25 font-mono">
                  waiting for data…
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={140}>
                  <AreaChart data={chart.data} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
                    <defs>
                      {gpuKeys.map((key, i) => {
                        const color = gpuCards.length > 1 ? GPU_CHART_COLORS[i % GPU_CHART_COLORS.length] : chart.color;
                        return (
                          <linearGradient key={key} id={`g${ci}-${i}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={color} stopOpacity={0.2} />
                            <stop offset="95%" stopColor={color} stopOpacity={0} />
                          </linearGradient>
                        );
                      })}
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis dataKey="label" tick={{ fontSize: 9, fill: tickColor }} interval="preserveStartEnd" />
                    <YAxis tick={{ fontSize: 9, fill: tickColor }} width={42} tickFormatter={(v) => `${v}${chart.unit}`} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [chart.formatter(v as number)]} />
                    {gpuKeys.length > 1 && <Legend wrapperStyle={{ fontSize: 10, color: tickColor }} />}
                    {gpuKeys.map((key, i) => {
                      const color = gpuCards.length > 1 ? GPU_CHART_COLORS[i % GPU_CHART_COLORS.length] : chart.color;
                      return (
                        <Area key={key} type="monotone" dataKey={key} stroke={color}
                          fill={`url(#g${ci}-${i})`} dot={false} strokeWidth={1.5}
                          name={key} isAnimationActive={false} />
                      );
                    })}
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          ))}
        </div>
      )}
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
  const { data: gpuPrometheus, isLoading } = useGpuPrometheus(serverId);

  const gpuCards = gpuPrometheus?.gpuCards ?? [];
  const containerUsage = gpuPrometheus?.containerUsage ?? [];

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
              No GPU data yet — Prometheus may not be scraping this server.
            </p>
          ) : (
            <div className="space-y-5">
              <GpuOverviewCards gpus={gpuCards} />
              <PrometheusChartsSection serverId={serverId} />
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
                <RealtimeContainerTable data={containerUsage} />
                <DailyReportSection serverId={serverId} />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
