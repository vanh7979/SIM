import type { ContainerDto } from '@/types/api.types';

interface Props { containers: ContainerDto[] }

export default function ContainerStatsBar({ containers }: Props) {
  const running = containers.filter(c => c.status === 'running').length;
  const stopped = containers.filter(c => ['exited', 'stopped'].includes(c.status)).length;
  const paused  = containers.filter(c => c.status === 'paused').length;

  const stats = [
    { label: 'Total',          value: containers.length, sub: 'containers', color: 'color-mix(in srgb, var(--foreground) 75%, transparent)', delay: '0ms'   },
    { label: 'Running',        value: running,           sub: 'active',     color: '#34d399',               delay: '60ms'  },
    { label: 'Stopped/Exited', value: stopped,           sub: 'offline',    color: '#f87171',               delay: '120ms' },
    { label: 'Paused',         value: paused,            sub: 'suspended',  color: '#fbbf24',               delay: '180ms' },
  ];

  return (
    <div className="grid grid-cols-4 gap-3 mb-5">
      {stats.map(s => (
        <div key={s.label} className="stat-card" style={{ animationDelay: s.delay }}>
          <p className="text-xs font-mono uppercase tracking-[0.18em] mb-1.5 text-foreground/30">{s.label}</p>
          <p className="text-xl font-mono font-semibold" style={{ color: s.color }}>{s.value}</p>
          <p className="text-xs font-mono mt-1 text-foreground/25">{s.sub}</p>
        </div>
      ))}
    </div>
  );
}
