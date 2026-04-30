import { useState, useMemo } from 'react';
import { Loader2, Clock, ArrowUpDown, TrendingUp, Search } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, Legend,
} from 'recharts';
import { useContainerReport } from '@/hooks/useReports';
import { useUiStore, resolveTheme } from '@/store/uiStore';
import type { ContainerReportDto } from '@/types/api.types';

const RANGES = ['5m', '15m', '30m', '1h', '6h', '24h', '7d', '14d'] as const;
type Range = (typeof RANGES)[number];
type SortBy = 'cpu' | 'memory';

const RANGE_LABELS: Record<Range, string> = {
  '5m': 'Last 5 min', '15m': 'Last 15 min', '30m': 'Last 30 min',
  '1h': 'Last 1 hour', '6h': 'Last 6 hours', '24h': 'Last 24 hours',
  '7d': 'Last 7 days', '14d': 'Last 14 days',
};

const colors = { cpu: '#38bdf8', memory: '#a78bfa', memoryMb: '#fb923c' };

function useIsDark() {
  const theme = useUiStore((s) => s.theme);
  return resolveTheme(theme) === 'dark';
}

function chartTokens(isDark: boolean) {
  return {
    grid:        isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)',
    tick:        isDark ? 'rgba(255,255,255,0.30)' : 'rgba(0,0,0,0.40)',
    tickY:       isDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.50)',
    tooltipBg:   isDark ? '#1a1a1a' : '#ffffff',
    tooltipBorder: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)',
    tooltipColor:  isDark ? '#e5e5e5' : '#111111',
    cursor:      isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)',
  };
}

function TopBar({
  data,
  dataKey,
  color,
  label,
  onSelect,
}: {
  data: ContainerReportDto[];
  dataKey: keyof ContainerReportDto;
  color: string;
  label: string;
  onSelect: (row: ContainerReportDto) => void;
}) {
  const isDark = useIsDark();
  const t = chartTokens(isDark);

  const chartData = data.slice(0, 10).map((d) => ({
    name: d.containerName.length > 22 ? d.containerName.slice(0, 20) + '…' : d.containerName,
    value: d[dataKey] as number,
    raw: d,
  }));

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-mono text-foreground/50 mb-3">{label}</p>
      {chartData.length === 0 ? (
        <p className="text-xs text-foreground/30 text-center py-6">No data</p>
      ) : (
        <ResponsiveContainer width="100%" height={240}>
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ left: 8, right: 16 }}
            onClick={(e) => {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const raw = (e as any)?.activePayload?.[0]?.payload?.raw as ContainerReportDto | undefined;
              if (raw) onSelect(raw);
            }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={t.grid} />
            <XAxis type="number" tick={{ fontSize: 10, fill: t.tick }} />
            <YAxis
              type="category"
              dataKey="name"
              width={130}
              tick={{ fontSize: 10, fill: t.tickY }}
            />
            <Tooltip
              contentStyle={{
                background: t.tooltipBg,
                border: `1px solid ${t.tooltipBorder}`,
                borderRadius: 8,
                fontSize: 11,
                color: t.tooltipColor,
              }}
              formatter={(v: unknown) => [`${(v as number).toFixed(2)}%`, label]}
              cursor={{ fill: t.cursor }}
            />
            <Bar
              dataKey="value"
              fill={color}
              radius={[0, 4, 4, 0]}
              maxBarSize={20}
              style={{ cursor: 'pointer' }}
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

function TimeSeriesPanel({
  containerName,
  serverId,
  range,
}: {
  containerName: string;
  serverId: string;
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
      <div className="flex items-center justify-center py-10">
        <Loader2 size={16} className="animate-spin text-foreground/30" />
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
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={chartData} margin={{ left: 0, right: 16 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={t.grid} />
        <XAxis dataKey="time" tick={{ fontSize: 9, fill: t.tick }} />
        <YAxis tick={{ fontSize: 10, fill: t.tick }} unit="%" />
        <Tooltip
          contentStyle={{
            background: t.tooltipBg,
            border: `1px solid ${t.tooltipBorder}`,
            borderRadius: 8,
            fontSize: 11,
            color: t.tooltipColor,
          }}
          formatter={(v: unknown) => `${(v as number).toFixed(2)}%`}
        />
        <Legend wrapperStyle={{ fontSize: 11, color: t.tickY }} />
        <Line type="monotone" dataKey="cpu" stroke={colors.cpu} dot={false} strokeWidth={1.5} name="CPU %" />
        <Line type="monotone" dataKey="memory" stroke={colors.memory} dot={false} strokeWidth={1.5} name="Mem %" />
      </LineChart>
    </ResponsiveContainer>
  );
}

export default function ContainerReportTab({ serverId }: { serverId: string }) {
  const [range, setRange] = useState<Range>('24h');
  const [sort, setSort] = useState<SortBy>('cpu');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ContainerReportDto | null>(null);

  const { data, isLoading } = useContainerReport({ serverId, range, sort, top: 500 });
  const summary = data?.summary ?? [];

  const filtered = useMemo(
    () => summary.filter((r) => r.containerName.toLowerCase().includes(search.toLowerCase())),
    [summary, search],
  );

  const handleSelect = (row: ContainerReportDto) =>
    setSelected((prev) =>
      prev?.containerName === row.containerName ? null : row,
    );

  return (
    <div className="p-5 space-y-5 overflow-y-auto h-full">
      {/* Controls */}
      <div className="flex items-center justify-end gap-2 flex-wrap">
        <select
          value={range}
          onChange={(e) => { setRange(e.target.value as Range); setSelected(null); }}
          className="px-2.5 py-1 rounded text-xs font-mono bg-card border border-border
            text-foreground/70 hover:text-foreground/90 outline-none cursor-pointer transition-colors"
        >
          {RANGES.map((r) => (
            <option key={r} value={r}>{RANGE_LABELS[r]}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setSort(sort === 'cpu' ? 'memory' : 'cpu')}
          className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-mono
            border border-border text-foreground/50 hover:text-foreground/75 transition-colors"
        >
          <ArrowUpDown size={11} />
          {sort === 'cpu' ? 'CPU' : 'Mem'}
        </button>
        <div className="relative">
          <Search size={11} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground/30" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search containers..."
            className="h-7 w-44 pl-7 pr-3 text-xs font-mono rounded border border-border
              bg-transparent text-foreground/75 placeholder:text-foreground/30 outline-none"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 size={18} className="animate-spin text-foreground/30" />
        </div>
      ) : (
        <>
          {/* Bar charts */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <TopBar
              data={filtered}
              dataKey="avgCpu"
              color={colors.cpu}
              label="Top CPU (avg %)"
              onSelect={handleSelect}
            />
            <TopBar
              data={filtered}
              dataKey="avgMemory"
              color={colors.memory}
              label="Top Memory (avg %)"
              onSelect={handleSelect}
            />
          </div>

          {/* Detail table */}
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-4 py-2.5 border-b border-border flex items-center gap-2">
              <TrendingUp size={13} className="text-foreground/35" />
              <span className="text-xs font-mono text-foreground/50">Breakdown</span>
              <span className="text-xs font-mono text-foreground/30 ml-auto">{filtered.length} containers</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-foreground/40 text-xs font-mono">
                    <th className="text-left px-4 py-2 font-medium">Container</th>
                    <th className="text-right px-4 py-2 font-medium">Avg CPU</th>
                    <th className="text-right px-4 py-2 font-medium">Max CPU</th>
                    <th className="text-right px-4 py-2 font-medium">Avg Mem</th>
                    <th className="text-right px-4 py-2 font-medium">Max Mem</th>
                    <th className="text-right px-4 py-2 font-medium">Avg MB</th>
                    <th className="text-right px-4 py-2 font-medium">Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => (
                    <tr
                      key={row.containerName}
                      onClick={() => handleSelect(row)}
                      className={`border-b border-border/50 cursor-pointer transition-colors text-xs
                        ${selected?.containerName === row.containerName
                          ? 'bg-sidebar-primary/10'
                          : 'hover:bg-foreground/[5%]'
                        }`}
                    >
                      <td className="px-4 py-2 font-mono text-foreground/80">{row.containerName}</td>
                      <td className="px-4 py-2 text-right font-mono text-[#38bdf8]">{row.avgCpu.toFixed(2)}%</td>
                      <td className="px-4 py-2 text-right font-mono text-foreground/40">{row.maxCpu.toFixed(2)}%</td>
                      <td className="px-4 py-2 text-right font-mono text-[#a78bfa]">{row.avgMemory.toFixed(2)}%</td>
                      <td className="px-4 py-2 text-right font-mono text-foreground/40">{row.maxMemory.toFixed(2)}%</td>
                      <td className="px-4 py-2 text-right font-mono text-[#fb923c]">{row.avgMemoryMb.toFixed(1)} MB</td>
                      <td className="px-4 py-2 text-right font-mono text-foreground/40">{(row.dataPoints / 12).toFixed(1)}h</td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-foreground/40 text-xs">
                        <Clock size={18} className="mx-auto mb-2 opacity-40" />
                        No metrics yet — data appears after the first collection cycle (~5 min).
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Time series for selected container */}
          {selected && (
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-xs font-mono text-foreground/40 mb-3">
                Trend:{' '}
                <span className="text-foreground/75">{selected.containerName}</span>
              </p>
              <TimeSeriesPanel
                containerName={selected.containerName}
                serverId={serverId}
                range={range}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
