import { useState } from 'react';
import { Loader2, Clock, ArrowUpDown, TrendingUp } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, Legend,
} from 'recharts';
import { useContainerReport } from '@/hooks/useReports';
import type { ContainerReportDto } from '@/types/api.types';

const RANGES = ['1h', '6h', '24h', '7d', '14d'] as const;
type Range = (typeof RANGES)[number];
type SortBy = 'cpu' | 'memory';

const RANGE_LABELS: Record<Range, string> = {
  '1h': '1H', '6h': '6H', '24h': '24H', '7d': '7D', '14d': '14D',
};

const colors = { cpu: '#38bdf8', memory: '#a78bfa', memoryMb: '#fb923c' };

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
  const chartData = data.slice(0, 10).map((d) => ({
    name: d.containerName.length > 22 ? d.containerName.slice(0, 20) + '…' : d.containerName,
    value: d[dataKey] as number,
    raw: d,
  }));

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-mono text-foreground/40 mb-3">{label}</p>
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
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis type="number" tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.3)' }} />
            <YAxis
              type="category"
              dataKey="name"
              width={130}
              tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.45)' }}
            />
            <Tooltip
              contentStyle={{
                background: '#1a1a1a',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 8,
                fontSize: 11,
              }}
              formatter={(v: unknown) => [`${(v as number).toFixed(2)}%`, label]}
              cursor={{ fill: 'rgba(255,255,255,0.04)' }}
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
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
        <XAxis dataKey="time" tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.3)' }} />
        <YAxis tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.3)' }} unit="%" />
        <Tooltip
          contentStyle={{
            background: '#1a1a1a',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 8,
            fontSize: 11,
          }}
          formatter={(v: unknown) => `${(v as number).toFixed(2)}%`}
        />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Line type="monotone" dataKey="cpu" stroke={colors.cpu} dot={false} strokeWidth={1.5} name="CPU %" />
        <Line type="monotone" dataKey="memory" stroke={colors.memory} dot={false} strokeWidth={1.5} name="Mem %" />
      </LineChart>
    </ResponsiveContainer>
  );
}

export default function ContainerReportTab({ serverId }: { serverId: string }) {
  const [range, setRange] = useState<Range>('24h');
  const [sort, setSort] = useState<SortBy>('cpu');
  const [selected, setSelected] = useState<ContainerReportDto | null>(null);

  const { data, isLoading } = useContainerReport({ serverId, range, sort, top: 30 });
  const summary = data?.summary ?? [];

  const handleSelect = (row: ContainerReportDto) =>
    setSelected((prev) =>
      prev?.containerName === row.containerName ? null : row,
    );

  return (
    <div className="p-5 space-y-5 overflow-y-auto h-full">
      {/* Controls */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-1">
          {RANGES.map((r) => (
            <button
              type="button"
              key={r}
              onClick={() => { setRange(r); setSelected(null); }}
              className={`px-2.5 py-1 rounded text-xs font-mono transition-colors ${
                range === r
                  ? 'bg-sidebar-primary/15 text-sidebar-primary border border-sidebar-primary/30'
                  : 'text-foreground/40 hover:text-foreground/60 border border-transparent'
              }`}
            >
              {RANGE_LABELS[r]}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setSort(sort === 'cpu' ? 'memory' : 'cpu')}
          className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-mono
            border border-border text-foreground/40 hover:text-foreground/60 transition-colors"
        >
          <ArrowUpDown size={11} />
          {sort === 'cpu' ? 'CPU' : 'Mem'}
        </button>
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
              data={summary}
              dataKey="avgCpu"
              color={colors.cpu}
              label="Top CPU (avg %)"
              onSelect={handleSelect}
            />
            <TopBar
              data={summary}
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
              <span className="text-xs text-foreground/25 ml-auto">{summary.length} containers</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-foreground/35 text-xs font-mono">
                    <th className="text-left px-4 py-2">Container</th>
                    <th className="text-right px-4 py-2">Avg CPU</th>
                    <th className="text-right px-4 py-2">Max CPU</th>
                    <th className="text-right px-4 py-2">Avg Mem</th>
                    <th className="text-right px-4 py-2">Max Mem</th>
                    <th className="text-right px-4 py-2">Avg MB</th>
                    <th className="text-right px-4 py-2">Points</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.map((row) => (
                    <tr
                      key={row.containerName}
                      onClick={() => handleSelect(row)}
                      className={`border-b border-border/50 cursor-pointer transition-colors text-xs
                        ${selected?.containerName === row.containerName
                          ? 'bg-sidebar-primary/5'
                          : 'hover:bg-foreground/[3%]'
                        }`}
                    >
                      <td className="px-4 py-2 font-mono text-foreground/75">{row.containerName}</td>
                      <td className="px-4 py-2 text-right font-mono text-[#38bdf8]">{row.avgCpu.toFixed(2)}%</td>
                      <td className="px-4 py-2 text-right font-mono text-foreground/35">{row.maxCpu.toFixed(2)}%</td>
                      <td className="px-4 py-2 text-right font-mono text-[#a78bfa]">{row.avgMemory.toFixed(2)}%</td>
                      <td className="px-4 py-2 text-right font-mono text-foreground/35">{row.maxMemory.toFixed(2)}%</td>
                      <td className="px-4 py-2 text-right font-mono text-[#fb923c]">{row.avgMemoryMb.toFixed(1)}</td>
                      <td className="px-4 py-2 text-right text-foreground/25">{row.dataPoints}</td>
                    </tr>
                  ))}
                  {summary.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-foreground/30 text-xs">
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
