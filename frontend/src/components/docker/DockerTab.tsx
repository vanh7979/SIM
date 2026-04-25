import { useState, useEffect, lazy, Suspense } from 'react';
import { Loader2 } from 'lucide-react';

const ImagesTab  = lazy(() => import('./images/ImagesTab'));
const VolumesTab = lazy(() => import('./volumes/VolumesTab'));
const NetworksTab = lazy(() => import('./networks/NetworksTab'));
const ComposeTab = lazy(() => import('./compose/ComposeTab'));

type SubTab = 'images' | 'volumes' | 'networks' | 'compose';

const SUB_TABS: { key: SubTab; label: string }[] = [
  { key: 'images',   label: 'Images'   },
  { key: 'volumes',  label: 'Volumes'  },
  { key: 'networks', label: 'Networks' },
  { key: 'compose',  label: 'Compose'  },
];

interface Props { serverId: string }

export default function DockerTab({ serverId }: Props) {
  const [active, setActive] = useState<SubTab>('images');
  // Keep sub-tab panels mounted once visited so their state (e.g. loaded compose file) persists
  const [visited, setVisited] = useState<Set<SubTab>>(new Set(['images']));
  useEffect(() => { setVisited(prev => new Set([...prev, active])); }, [active]);

  return (
    <div className="flex flex-col h-full overflow-hidden bg-background">
      {/* Sub-tab bar */}
      <div style={{
        display: 'flex', gap: 2, padding: '10px 24px 0',
        borderBottom: '1px solid var(--border)',
        flexShrink: 0,
      }}>
        {SUB_TABS.map(t => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActive(t.key)}
            style={{
              padding: '6px 16px',
              fontSize: 12,
              fontFamily: 'ui-monospace,monospace',
              border: 'none',
              cursor: 'pointer',
              borderRadius: '6px 6px 0 0',
              transition: 'all 0.15s',
              background: active === t.key ? 'var(--card)' : 'transparent',
              color: active === t.key
                ? 'color-mix(in srgb, var(--foreground) 85%, transparent)'
                : 'color-mix(in srgb, var(--foreground) 40%, transparent)',
              borderBottom: active === t.key ? '2px solid #38bdf8' : '2px solid transparent',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex flex-col flex-1 min-h-0">
        <Suspense fallback={
          <div className="flex items-center justify-center flex-1">
            <Loader2 size={20} className="animate-spin text-foreground/30" />
          </div>
        }>
          {visited.has('images')   && <div className={active === 'images'   ? 'tab-panel-contents' : 'hidden'}><ImagesTab   serverId={serverId} /></div>}
          {visited.has('volumes')  && <div className={active === 'volumes'  ? 'tab-panel-contents' : 'hidden'}><VolumesTab  serverId={serverId} /></div>}
          {visited.has('networks') && <div className={active === 'networks' ? 'tab-panel-contents' : 'hidden'}><NetworksTab serverId={serverId} /></div>}
          {visited.has('compose')  && <div className={active === 'compose'  ? 'tab-panel-contents' : 'hidden'}><ComposeTab  serverId={serverId} /></div>}
        </Suspense>
      </div>
    </div>
  );
}
