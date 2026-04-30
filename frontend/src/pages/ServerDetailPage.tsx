import { lazy, Suspense, useRef, useEffect, useState, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  Terminal, Box, FolderOpen, LayoutDashboard, Settings2,
  Loader2, Cpu, MemoryStick, HardDrive,
  Globe, Tag, Clock, Activity, MonitorDot, Users, Layers,
  BarChart2, ExternalLink,
} from 'lucide-react';
import { useServerDetail, useServerById } from '@/hooks/useServers';
import { useGpuAvailability } from '@/hooks/useReports';
import type { Server } from '@/types';
import '@/styles/workspace.css';

const GRAFANA_HOST = '101.96.66.225';
const GRAFANA_BASE = `http://${GRAFANA_HOST}:8001`;

function buildServerDetailUrl(serverIpAddress: string, internalIp: string | undefined) {
  // Nếu server này chính là máy chạy Grafana → Grafana thấy nó là localhost
  const varServer = serverIpAddress === GRAFANA_HOST ? 'localhost' : (internalIp ?? 'localhost');
  return `${GRAFANA_BASE}/d/sim-server-detail/server-detail-observability?orgId=1&from=now-6h&to=now&timezone=browser&refresh=10s&var-server=${encodeURIComponent(varServer)}`;
}

const ContainersTab   = lazy(() => import('@/components/containers/ContainersTab'));
const ServicesTab     = lazy(() => import('@/components/services/ServicesTab'));
const ProcessesTab    = lazy(() => import('@/components/processes/ProcessesTab'));
const ServerWorkspace = lazy(() => import('@/components/workspace/ServerWorkspace'));
const TerminalTab     = lazy(() => import('@/components/workspace/TerminalTab'));
const DockerTab       = lazy(() => import('@/components/docker/DockerTab'));
const ContainerReportTab = lazy(() => import('@/components/containers/ContainerReportTab'));
const GpuTab = lazy(() => import('@/components/gpu/GpuTab'));

type TabKey = 'overview' | 'containers' | 'services' | 'processes' | 'files' | 'terminal' | 'docker' | 'report' | 'gpu';

const TABS: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: 'overview',   label: 'Overview',   icon: <LayoutDashboard size={16} strokeWidth={1.75} /> },
  { key: 'containers', label: 'Containers', icon: <Box size={16} strokeWidth={1.75} /> },
  { key: 'services',   label: 'Services',   icon: <Settings2 size={16} strokeWidth={1.75} /> },
  { key: 'processes',  label: 'Processes',  icon: <MonitorDot size={16} strokeWidth={1.75} /> },
  { key: 'files',      label: 'Files',      icon: <FolderOpen size={16} strokeWidth={1.75} /> },
  { key: 'terminal',   label: 'Terminal',   icon: <Terminal size={16} strokeWidth={1.75} /> },
  { key: 'docker',     label: 'Docker',     icon: <Layers size={16} strokeWidth={1.75} /> },
  { key: 'gpu',        label: 'GPU',        icon: <Cpu size={16} strokeWidth={1.75} /> },
  { key: 'report',     label: 'Report',     icon: <BarChart2 size={16} strokeWidth={1.75} /> },
];

/* ─── Metric fill — dynamic width via imperative DOM ─────────────────────── */
function MetricFill({ value, cls }: { value: number | null; cls: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.style.setProperty('--fill', value !== null ? `${value.toFixed(1)}%` : '0%');
  }, [value]);
  return <div ref={ref} className={`overview-metric-fill ${cls}`} />;
}

function formatUptime(s: number | null): string {
  if (s === null) return '—';
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

/* ─── Overview tab ────────────────────────────────────────────────────────── */
function ServerOverview({
  server,
  internalIp,
}: {
  server: Server | null | undefined;
  internalIp?: string;
}) {
  if (!server) {
    return (
      <div className="tab-fallback">
        <Loader2 size={22} className="animate-spin tab-loader-icon" />
      </div>
    );
  }

  const m = server.metrics;

  const statusCls = { UP: 'is-up', DOWN: 'is-down', UNKNOWN: 'is-unk' }[server.status] ?? 'is-unk';

  const metricCards = [
    { label: 'CPU Usage', value: m.cpu,    icon: <Cpu size={18} strokeWidth={1.75} className="text-[#38bdf8]" />, fillCls: 'fill-cpu',  iconCls: 'metric-icon-cpu',  valCls: 'metric-val-cpu'  },
    { label: 'Memory',    value: m.memory, icon: <MemoryStick size={18} strokeWidth={1.75} className="text-[#a78bfa]" />, fillCls: 'fill-ram',  iconCls: 'metric-icon-ram',  valCls: 'metric-val-ram'  },
    { label: 'Disk',      value: m.disk,   icon: <HardDrive size={18} strokeWidth={1.75} className="text-[#fb923c]" />, fillCls: 'fill-disk', iconCls: 'metric-icon-disk', valCls: 'metric-val-disk' },
  ];

  const infoBlocks: { icon: React.ReactNode; label: string; value: string; mono?: boolean }[] = [
    {
      icon: <Globe size={15} strokeWidth={1.75} />,
      label: 'IP Address',
      value: server.ipAddress,
      mono: true,
    },
    {
      icon: <Tag size={15} strokeWidth={1.75} />,
      label: 'Role',
      value: server.role,
    },
    {
      icon: <Clock size={15} strokeWidth={1.75} />,
      label: 'Uptime',
      value: formatUptime(m.uptimeSeconds),
      mono: true,
    },
    {
      icon: <Activity size={15} strokeWidth={1.75} />,
      label: 'Load Average (1m)',
      value: m.loadAvg1m !== null ? m.loadAvg1m.toFixed(2) : '—',
      mono: true,
    },
    {
      icon: <Users size={15} strokeWidth={1.75} />,
      label: 'Assigned To',
      value: server.assignments?.length
        ? server.assignments.map(a => a.fullName).join(', ')
        : (server.assignedTo ?? '—'),
    },
  ];

  return (
    <div className="overview-page">

      {/* Header */}
      <div className="overview-header flex justify-between items-center gap-4">

        {/* Left: server name + status row */}
        <div className="min-w-0">
          <h2 className="overview-server-name">{server.name}</h2>
          <div className="overview-meta-row">
            <span className={`overview-status ${statusCls}`}>
              <span className="overview-status-dot" />
              {server.status}
            </span>
            <span className="overview-ip">{server.ipAddress}</span>
            <span className="overview-role-tag">{server.role}</span>
          </div>
        </div>

        {/* Right: Grafana observability shortcut */}
        <a
          href={buildServerDetailUrl(server.ipAddress, internalIp)}
          target="_blank"
          rel="noopener noreferrer"
          title={`Open Grafana metrics for ${server.name}`}
          className="flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-mono
            border transition-all duration-150 select-none
            border-sidebar-primary/25 text-sidebar-primary/80
            hover:bg-sidebar-primary/8 hover:border-sidebar-primary/45 hover:text-sidebar-primary
            active:scale-[0.97]"
        >
          <BarChart2 size={13} />
          View Metrics
          <ExternalLink size={11} className="opacity-50" />
        </a>

      </div>

      {/* Metrics */}
      <p className="overview-section-label">Performance</p>
      <div className="overview-metrics-grid">
        {metricCards.map(({ label, value, icon, fillCls, iconCls, valCls }) => (
          <div key={label} className="overview-metric-card">
            <div className="overview-metric-icon-row">
              <div className={`overview-metric-icon ${iconCls}`}>
                {icon}
              </div>
              <span className="overview-metric-label-sm">{label}</span>
            </div>
            <p className={`overview-metric-big-val ${value !== null ? valCls : 'metric-val-dim'}`}>
              {value !== null ? `${value.toFixed(1)}%` : '—'}
            </p>
            <div className="overview-metric-track">
              <MetricFill value={value} cls={fillCls} />
            </div>
            <p className="overview-metric-sub">
              {value !== null ? `${(100 - value).toFixed(1)}% available` : 'no data'}
            </p>
          </div>
        ))}
      </div>

      {/* Info grid */}
      <p className="overview-section-label overview-section-label-mt">System Info</p>
      <div className="overview-info-grid">
        {infoBlocks.map(({ icon, label, value, mono }) => (
          <div key={label} className="overview-info-block">
            <span className="overview-info-icon-label">
              {icon}{label}
            </span>
            <p className={`overview-info-value${mono ? ' mono' : ''}${value === '—' ? ' dim' : ''}`}>
              {value}
            </p>
          </div>
        ))}
      </div>


    </div>
  );
}

/* ─── Page ────────────────────────────────────────────────────────────────── */
export default function ServerDetailPage() {
  const { serverId = '' }               = useParams<{ serverId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab                       = (searchParams.get('tab') ?? 'overview') as TabKey;

  const { data: server }    = useServerDetail(serverId);
  const { data: serverDto } = useServerById(serverId);
  const serverName  = server?.name ?? serverId;
  const internalIp  = serverDto?.internalIp;

  const { data: gpuAvailability } = useGpuAvailability(serverId);
  const hasGpu = gpuAvailability?.hasGpu ?? false;

  const visibleTabs = useMemo(
    () => TABS.filter(t => t.key !== 'gpu' || hasGpu),
    [hasGpu],
  );

  // Keep heavy tabs mounted once visited so their internal state persists across tab switches
  const [dockerMounted,   setDockerMounted]   = useState(activeTab === 'docker');
  const [filesMounted,    setFilesMounted]    = useState(activeTab === 'files');
  const [terminalMounted, setTerminalMounted] = useState(activeTab === 'terminal');
  useEffect(() => { if (activeTab === 'docker')   setDockerMounted(true);   }, [activeTab]);
  useEffect(() => { if (activeTab === 'files')    setFilesMounted(true);    }, [activeTab]);
  useEffect(() => { if (activeTab === 'terminal') setTerminalMounted(true); }, [activeTab]);

  const setTab = (key: TabKey) => setSearchParams({ tab: key });

  return (
    <div className="flex flex-col h-[calc(100vh-56px)] overflow-hidden bg-background">

      {/* Tab bar */}
      <div className="ws-tabbar">
        {visibleTabs.map(t => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`ws-tab ${activeTab === t.key ? 'active' : ''}`}>
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex flex-col flex-1 min-h-0">
        <Suspense fallback={<div className="tab-fallback"><Loader2 size={22} className="animate-spin tab-loader-icon" /></div>}>
          {activeTab === 'overview'   && <ServerOverview server={server} internalIp={internalIp} />}
          {activeTab === 'containers' && <ContainersTab serverId={serverId} />}
          {activeTab === 'services'   && <ServicesTab serverId={serverId} />}
          {activeTab === 'processes'  && <ProcessesTab serverId={serverId} />}
          {filesMounted && (
            <div className={activeTab === 'files' ? 'flex flex-col flex-1 min-h-0' : 'hidden'}>
              <ServerWorkspace serverId={serverId} serverName={serverName} />
            </div>
          )}
          {terminalMounted && (
            <div className={activeTab === 'terminal' ? 'flex flex-col flex-1 min-h-0' : 'hidden'}>
              <TerminalTab serverId={serverId} />
            </div>
          )}
          {dockerMounted && (
            <div className={activeTab === 'docker' ? 'tab-panel-contents' : 'hidden'}>
              <DockerTab serverId={serverId} />
            </div>
          )}
          {activeTab === 'gpu' && hasGpu && <GpuTab serverId={serverId} />}
          {activeTab === 'report' && <ContainerReportTab serverId={serverId} />}
        </Suspense>
      </div>

    </div>
  );
}
