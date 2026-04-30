import { useState } from 'react';
import { Loader2, Thermometer, Zap, MemoryStick, Activity } from 'lucide-react';
import { useGpuRealtime, useGpuReport } from '@/hooks/useReports';
import type { GpuCardDto } from '@/types/api.types';

const RANGES = ['5m', '15m', '30m', '1h', '6h', '24h', '7d', '14d'] as const;
type Range = (typeof RANGES)[number];

const RANGE_LABELS: Record<Range, string> = {
  '5m': 'Last 5 min', '15m': 'Last 15 min', '30m': 'Last 30 min',
  '1h': 'Last 1 hour', '6h': 'Last 6 hours', '24h': 'Last 24 hours',
  '7d': 'Last 7 days', '14d': 'Last 14 days',
};

const colors = {
  util: '#10b981',
  memory: '#a78bfa',
  temp: '#f59e0b',
  power: '#ef4444',
};

function tempColor(temp: number): string {
  if (temp >= 85) return '#ef4444';
  if (temp >= 70) return '#f59e0b';
  return '#10b981';
}

function formatMb(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb.toFixed(0)} MB`;
}

/* ─── GPU Overview Cards (realtime) ─── */

function GpuOverviewCards({ gpus }: { gpus: GpuCardDto[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
      {gpus.map((g) => {
        const vramPct = g.memoryTotalMb > 0
          ? (g.memoryUsedMb / g.memoryTotalMb) * 100 : 0;
        const powerPct = g.powerLimitWatts > 0
          ? (g.powerDrawWatts / g.powerLimitWatts) * 100 : 0;

        return (
          <div key={g.gpuIndex} className="rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-foreground/40">GPU {g.gpuIndex}</span>
              <span className="text-xs font-mono text-foreground/60 truncate">{g.gpuName}</span>
            </div>

            {/* Utilization */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="flex items-center gap-1.5 text-xs text-foreground/50">
                  <Activity size={12} /> Utilization
                </span>
                <span className="text-sm font-mono font-semibold" style={{ color: colors.util }}>
                  {g.utilizationPercent.toFixed(1)}%
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-foreground/[8%] overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(g.utilizationPercent, 100)}%`, background: colors.util }} />
              </div>
            </div>

            {/* VRAM */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="flex items-center gap-1.5 text-xs text-foreground/50">
                  <MemoryStick size={12} /> VRAM
                </span>
                <span className="text-sm font-mono font-semibold" style={{ color: colors.memory }}>
                  {formatMb(g.memoryUsedMb)} / {formatMb(g.memoryTotalMb)}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-foreground/[8%] overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(vramPct, 100)}%`, background: colors.memory }} />
              </div>
            </div>

            {/* Temperature */}
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs text-foreground/50">
                <Thermometer size={12} /> Temperature
              </span>
              <span className="text-sm font-mono font-semibold" style={{ color: tempColor(g.temperatureCelsius) }}>
                {g.temperatureCelsius.toFixed(0)}°C
              </span>
            </div>

            {/* Power */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="flex items-center gap-1.5 text-xs text-foreground/50">
                  <Zap size={12} /> Power
                </span>
                <span className="text-sm font-mono font-semibold" style={{ color: colors.power }}>
                  {g.powerDrawWatts.toFixed(0)}W / {g.powerLimitWatts.toFixed(0)}W
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-foreground/[8%] overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(powerPct, 100)}%`, background: colors.power }} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ─── Per-Container GPU Table (historical) ─── */

function ContainerGpuTable({ data }: { data: { containerName: string; avgGpuMemoryMb: number; maxGpuMemoryMb: number; dataPoints: number }[] }) {
  if (data.length === 0) return null;

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="px-4 py-2.5 border-b border-border flex items-center gap-2">
        <MemoryStick size={13} className="text-foreground/35" />
        <span className="text-xs font-mono text-foreground/50">Per-Container GPU Memory</span>
        <span className="text-xs font-mono text-foreground/30 ml-auto">{data.length} containers</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-foreground/40 text-xs font-mono">
              <th className="text-left px-4 py-2 font-medium">Container</th>
              <th className="text-right px-4 py-2 font-medium">Avg VRAM</th>
              <th className="text-right px-4 py-2 font-medium">Max VRAM</th>
              <th className="text-right px-4 py-2 font-medium">Samples</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row.containerName} className="border-b border-border/50 text-xs hover:bg-foreground/[5%] transition-colors">
                <td className="px-4 py-2 font-mono text-foreground/80">{row.containerName}</td>
                <td className="px-4 py-2 text-right font-mono text-[#a78bfa]">{formatMb(row.avgGpuMemoryMb)}</td>
                <td className="px-4 py-2 text-right font-mono text-foreground/40">{formatMb(row.maxGpuMemoryMb)}</td>
                <td className="px-4 py-2 text-right font-mono text-foreground/30">{row.dataPoints}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ─── Main Component ─── */

export default function GpuTab({ serverId }: { serverId: string }) {
  const [range, setRange] = useState<Range>('24h');
  const { data: realtime, isLoading: realtimeLoading } = useGpuRealtime(serverId);
  const { data: report, isLoading: reportLoading } = useGpuReport({ serverId, range });

  const gpuCards = realtime?.gpuCards ?? [];
  const containerUsage = report?.containerUsage ?? [];
  const isLoading = realtimeLoading && reportLoading;

  return (
    <div className="p-5 space-y-5 overflow-y-auto h-full">
      {/* Range selector */}
      <div className="flex items-center justify-end">
        <select
          value={range}
          onChange={(e) => setRange(e.target.value as Range)}
          className="px-2.5 py-1 rounded text-xs font-mono bg-card border border-border
            text-foreground/70 hover:text-foreground/90 outline-none cursor-pointer transition-colors"
        >
          {RANGES.map((r) => (
            <option key={r} value={r}>{RANGE_LABELS[r]}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 size={18} className="animate-spin text-foreground/30" />
        </div>
      ) : (
        <>
          <GpuOverviewCards gpus={gpuCards} />
          <ContainerGpuTable data={containerUsage} />

          {gpuCards.length === 0 && containerUsage.length === 0 && (
            <p className="text-xs text-foreground/30 text-center py-8">
              No GPU data yet — data appears after the first collection cycle (~5 min).
            </p>
          )}
        </>
      )}
    </div>
  );
}