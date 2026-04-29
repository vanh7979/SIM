import { useState } from 'react';
import { Loader2, BarChart3, TrendingUp, Clock, ArrowUpDown } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, Legend,
} from 'recharts';
import { useContainerReport } from '@/hooks/useReports';
import { useUiStore, resolveTheme } from '@/store/uiStore';
import type { ContainerReportDto } from '@/types/api.types';

const RANGES = ['1h', '6h', '24h', '7d', '14d'] as const;
type Range = (typeof RANGES)[number];
type SortBy = 'cpu' | 'memory';

const RANGE_LABELS: Record<Range, string> = {
  '1h': '1 Hour', '6h': '6 Hours', '24h': '24 Hours', '7d': '7 Days', '14d': '14 Days',
};

const chartColors = {
  cpu: '#38bdf8',
  memory: '#a78bfa',
  memoryMb: '#fb923c',
};

function useIsDark() {
  const theme = useUiStore((s) => s.theme);
  return resolveTheme(theme) === 'dark';
}

function chartTokens(isDark: boolean) {
  return {
    grid:          isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)',
    tick:          isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.45)',
    tickY:         isDark ? 'rgba(255,255,255,0.50)' : 'rgba(0,0,0,0.55)',
    tooltipBg:     isDark ? '#1a1a1a' : '#ffffff',
    tooltipBorder: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)',
    tooltipColor:  isDark ? '#e5e5e5' : '#111111',
    cursor:        isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)',
  };
}

function RangeSelector({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  return (
    <div className="flex gap-1">
      {RANGES.map((r) => (
        <button
          type="button"
          key={r}
          onClick={() => onChange(r)}
          className={`px-3 py-1.5 rounded-md text-xs font-mono transition-colors ${
            value === r
              ? 'bg-sidebar-primary/15 text-sidebar-primary border border-sidebar-primary/30'
              : 'text-foreground/50 hover:text-foreground/75 border border-transparent hover:border-border'
          }`}
        >
          {RANGE_LABELS[r]}
        </button>
      ))}
    </div>
  );
}

function TopChart({
  data,
  dataKey,
  color,
  label,
}: {
  data: ContainerReportDto[];
  dataKey: keyof ContainerReportDto;
  color: string;
  label: string;
}) {
  const isDark = useIsDark();
  const t = chartTokens(isDark);

  const chartData = data.slice(0, 10).map((d) => ({
    name: d.containerName.length > 20 ? d.containerName.slice(0, 18) + '…' : d.containerName,
    value: d[dataKey] as number,
    server: d.serverName,
  }));

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-sm font-mono text-foreground/50 mb-3">{label}</p>
      {chartData.length === 0 ? (
        <p className="text-xs text-foreground/30 text-center py-8">No data available</p>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={t.grid} />
            <XAxis type="number" tick={{ fontSize: 11, fill: t.tick }} />
            <YAxis
              type="category"
              dataKey="name"
              width={140}
              tick={{ fontSize: 11, fill: t.tickY }}
            />
            <Tooltip
              contentStyle={{
                background: t.tooltipBg,
                border: `1px solid ${t.tooltipBorder}`,
                borderRadius: 8,
                fontSize: 12,
                color: t.tooltipColor,
              }}
              formatter={(value: unknown) => [`${(value as number).toFixed(2)}%`, label]}
              labelFormatter={(name) => {
                const item = chartData.find((d) => d.name === name);
                return `${name} (${item?.server ?? ''})`;
              }}
              cursor={{ fill: t.cursor }}
            />
            <Bar dataKey="value" fill={color} radius={[0, 4, 4, 0]} maxBarSize={24} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

function TimeSeriesChart({
  containerName,
  serverId,
  range,
}: {
  containerName: string;
  serverId?: string;
  range: Range;
}) {
  const isDark = useIsDark();
  const t = chartTokens(isDark);

  const { data, isLoading } = useContainerReport(
    { serverId, range, containerName },
    !!containerName,
  );

  if (isLoading)
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 size={18} className="animate-spin text-foreground/30" />
      </div>
    );

  const ts = data?.timeSeries ?? [];
  if (ts.length === 0)
    return <p className="text-xs text-foreground/30 text-center py-8">No time series data</p>;

  const chartData = ts.map((p) => ({
    time: new Date(p.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    cpu: p.cpuPercent,
    memory: p.memoryPercent,
  }));

  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={chartData} margin={{ left: 0, right: 20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={t.grid} />
        <XAxis dataKey="time" tick={{ fontSize: 10, fill: t.tick }} />
        <YAxis tick={{ fontSize: 11, fill: t.tick }} unit="%" />
        <Tooltip
          contentStyle={{
            background: t.tooltipBg,
            border: `1px solid ${t.tooltipBorder}`,
            borderRadius: 8,
            fontSize: 12,
            color: t.tooltipColor,
          }}
          formatter={(v: unknown) => `${(v as number).toFixed(2)}%`}
        />
        <Legend wrapperStyle={{ fontSize: 12, color: t.tickY }} />
        <Line type="monotone" dataKey="cpu" stroke={chartColors.cpu} dot={false} strokeWidth={2} name="CPU %" />
        <Line type="monotone" dataKey="memory" stroke={chartColors.memory} dot={false} strokeWidth={2} name="Memory %" />
      </LineChart>
    </ResponsiveContainer>
  );
}

export default function AdminReportsPage() {
  const [range, setRange] = useState<Range>('24h');
  const [sort, setSort] = useState<SortBy>('cpu');
  const [selectedContainer, setSelectedContainer] = useState<ContainerReportDto | null>(null);

  const { data, isLoading } = useContainerReport({ range, sort, top: 20 });
  const summary = data?.summary ?? [];

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-[calc(100vh-56px)]">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2.5">
          <BarChart3 size={18} className="text-sidebar-primary" />
          <h1 className="text-lg font-mono font-semibold text-foreground/90">Container Resource Report</h1>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <RangeSelector value={range} onChange={(r) => { setRange(r); setSelectedContainer(null); }} />
          <button
            type="button"
            onClick={() => setSort(sort === 'cpu' ? 'memory' : 'cpu')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono
              border border-border text-foreground/50 hover:text-foreground/75 hover:border-foreground/20 transition-colors"
          >
            <ArrowUpDown size={12} />
            Sort: {sort === 'cpu' ? 'CPU' : 'Memory'}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 size={22} className="animate-spin text-foreground/30" />
        </div>
      ) : (
        <>
          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <TopChart data={summary} dataKey="avgCpu" color={chartColors.cpu} label="Top CPU Consumers (avg %)" />
            <TopChart data={summary} dataKey="avgMemory" color={chartColors.memory} label="Top Memory Consumers (avg %)" />
          </div>

          {/* Detail Table */}
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center gap-2">
              <TrendingUp size={14} className="text-foreground/40" />
              <span className="text-sm font-mono text-foreground/60">Detailed Breakdown</span>
              <span className="text-xs font-mono text-foreground/30 ml-auto">{summary.length} containers</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-foreground/40 text-xs font-mono">
                    <th className="text-left px-4 py-2.5 font-medium">Container</th>
                    <th className="text-left px-4 py-2.5 font-medium">Server</th>
                    <th className="text-right px-4 py-2.5 font-medium">Avg CPU</th>
                    <th className="text-right px-4 py-2.5 font-medium">Max CPU</th>
                    <th className="text-right px-4 py-2.5 font-medium">Avg Mem</th>
                    <th className="text-right px-4 py-2.5 font-medium">Max Mem</th>
                    <th className="text-right px-4 py-2.5 font-medium">Avg MB</th>
                    <th className="text-right px-4 py-2.5 font-medium">Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.map((row) => (
                    <tr
                      key={`${row.serverId}-${row.containerName}`}
                      onClick={() => setSelectedContainer(
                        selectedContainer?.containerName === row.containerName &&
                        selectedContainer?.serverId === row.serverId ? null : row
                      )}
                      className={`border-b border-border/50 cursor-pointer transition-colors text-xs
                        ${selectedContainer?.containerName === row.containerName &&
                          selectedContainer?.serverId === row.serverId
                          ? 'bg-sidebar-primary/10'
                          : 'hover:bg-foreground/[5%]'
                        }`}
                    >
                      <td className="px-4 py-2 font-mono text-foreground/80">{row.containerName}</td>
                      <td className="px-4 py-2 font-mono text-foreground/50">{row.serverName}</td>
                      <td className="px-4 py-2 text-right font-mono text-[#38bdf8]">{row.avgCpu.toFixed(2)}%</td>
                      <td className="px-4 py-2 text-right font-mono text-foreground/40">{row.maxCpu.toFixed(2)}%</td>
                      <td className="px-4 py-2 text-right font-mono text-[#a78bfa]">{row.avgMemory.toFixed(2)}%</td>
                      <td className="px-4 py-2 text-right font-mono text-foreground/40">{row.maxMemory.toFixed(2)}%</td>
                      <td className="px-4 py-2 text-right font-mono text-[#fb923c]">{row.avgMemoryMb.toFixed(1)} MB</td>
                      <td className="px-4 py-2 text-right font-mono text-foreground/40">{(row.dataPoints / 12).toFixed(1)}h</td>
                    </tr>
                  ))}
                  {summary.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-12 text-center text-foreground/40 text-sm">
                        <Clock size={20} className="mx-auto mb-2 opacity-40" />
                        No metrics collected yet. Data appears after the first collection cycle (5 min).
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Time Series for selected container */}
          {selectedContainer && (
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-mono text-foreground/50 mb-3">
                Trend: <span className="text-foreground/80">{selectedContainer.containerName}</span>
                <span className="text-foreground/30 ml-2">({selectedContainer.serverName})</span>
              </p>
              <TimeSeriesChart
                containerName={selectedContainer.containerName}
                serverId={selectedContainer.serverId}
                range={range}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
