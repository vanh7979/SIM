import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Loader2,
  Network,
  Terminal,
  X,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { serversApi, type CreateServerRequest, type ServerDto, type UpdateServerRequest } from '@/api/servers';
import { usersApi, type UserDto } from '@/api/users';

// ─── Types ────────────────────────────────────────────────────────────────────

type TestStatus = 'idle' | 'testing' | 'success' | 'error';
type Mode = 'create' | 'edit';

interface FormState {
  name: string;
  ipAddress: string;
  internalIp: string;
  agentPort: string;
  role: string;
  jobName: string;
  isActive: boolean;
  assignedUserIds: string[];
}

interface Props {
  mode: Mode;
  initialData?: ServerDto;
  onClose: () => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const ROLE_OPTIONS = ['master', 'worker', 'storage', 'gateway', 'monitoring'];

const EMPTY_FORM: FormState = {
  name: '',
  ipAddress: '',
  internalIp: '',
  agentPort: '9200',
  role: '',
  jobName: '',
  isActive: true,
  assignedUserIds: [],
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function inputCls(extra = '') {
  return [
    'w-full bg-muted border border-border rounded-lg px-3 py-2',
    'text-sm text-foreground/85 placeholder:text-foreground/20 font-mono',
    'focus:outline-none focus:border-[#00ffb2]/40 focus:bg-foreground/[0.06]',
    'focus:shadow-[0_0_0_3px_rgba(0,255,178,0.07)]',
    'transition-all duration-150',
    extra,
  ].join(' ');
}

function labelCls() {
  return 'block text-[11px] font-mono uppercase tracking-widest text-foreground/35 mb-1.5';
}

// ─── UserPicker ───────────────────────────────────────────────────────────────

function UserPicker({
  selectedIds,
  users,
  loading,
  onChange,
  fallbackAssignments,
}: {
  selectedIds: string[];
  users: UserDto[];
  loading: boolean;
  onChange: (ids: string[]) => void;
  fallbackAssignments?: { userId: string; fullName: string }[];
}) {
  const [open, setOpen]     = useState(false);
  const [search, setSearch] = useState('');
  const containerRef        = useRef<HTMLDivElement>(null);
  const dropdownRef         = useRef<HTMLDivElement>(null);
  const [dropPos, setDropPos] = useState<{ top: number; left: number; width: number }>({ top: 0, left: 0, width: 0 });

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      const inContainer = containerRef.current?.contains(target);
      const inDropdown  = dropdownRef.current?.contains(target);
      if (!inContainer && !inDropdown) {
        setOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const openDropdown = () => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setDropPos({ top: rect.bottom + 4, left: rect.left, width: rect.width });
    }
    setOpen(true);
  };

  const filtered = users.filter(u =>
    u.fullName.toLowerCase().includes(search.toLowerCase()) ||
    u.username.toLowerCase().includes(search.toLowerCase())
  );

  // Hiển thị chip: dùng pickerUsers nếu có, fallback sang assignments từ server
  const selectedUsers: { id: string; fullName: string; username: string }[] = selectedIds
    .map(id => {
      const fromList = users.find(u => u.id === id);
      if (fromList) return fromList;
      const fb = fallbackAssignments?.find(a => a.userId === id);
      if (fb) return { id: fb.userId, fullName: fb.fullName, username: '' };
      return null;
    }).filter((u): u is { id: string; fullName: string; username: string } => u !== null);

  const toggle = (userId: string) => {
    onChange(
      selectedIds.includes(userId)
        ? selectedIds.filter(id => id !== userId)
        : [...selectedIds, userId]
    );
  };

  const dropdown = open ? createPortal(
    <div
      ref={dropdownRef}
      className="rounded-lg border border-border bg-card shadow-xl overflow-y-auto"
      style={{ position: 'fixed', top: dropPos.top, left: dropPos.left, width: dropPos.width, maxHeight: 200, zIndex: 9999 }}
    >
      {loading && (
        <div className="flex items-center justify-center py-4">
          <Loader2 size={14} className="animate-spin text-foreground/30" />
        </div>
      )}
      {!loading && filtered.length === 0 && (
        <p className="text-xs font-mono text-foreground/30 px-3 py-2.5">
          {search ? 'No users match.' : 'No users found.'}
        </p>
      )}
      {!loading && filtered.map(u => {
        const selected = selectedIds.includes(u.id);
        return (
          <div
            key={u.id}
            className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-muted transition-colors"
            onMouseDown={e => { e.preventDefault(); toggle(u.id); }}
          >
            <div
              className="w-3.5 h-3.5 rounded border flex-shrink-0 flex items-center justify-center transition-all"
              style={selected ? { background: '#38bdf8', borderColor: '#38bdf8' } : { borderColor: 'var(--border)' }}
            >
              {selected && (
                <svg width="8" height="8" viewBox="0 0 8 8">
                  <polyline points="1,4 3,6 7,2" stroke="white" strokeWidth="1.5"
                    fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </div>
            <div className="flex-1 min-w-0 flex items-baseline gap-1.5">
              <span className="text-xs font-mono text-foreground/80 truncate">{u.fullName}</span>
              <span className="text-[10px] font-mono text-foreground/30 shrink-0">@{u.username}</span>
            </div>
          </div>
        );
      })}
    </div>,
    document.body
  ) : null;

  return (
    <div ref={containerRef} className="relative">
      {/* Input area */}
      <div
        className={[
          'min-h-[38px] w-full bg-muted border rounded-lg px-2 py-1.5 flex flex-wrap items-center gap-1.5 cursor-text transition-all duration-150',
          open ? 'border-[#00ffb2]/40 shadow-[0_0_0_3px_rgba(0,255,178,0.07)]' : 'border-border',
        ].join(' ')}
        onClick={openDropdown}
      >
        {/* Selected user chips */}
        {selectedUsers.map(u => (
          <span
            key={u.id}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono flex-shrink-0 bg-sky-400/10 border border-sky-400/22 text-sky-400"
          >
            {u.fullName}
            <button
              type="button"
              title="Remove"
              onClick={e => { e.stopPropagation(); toggle(u.id); }}
              className="ml-0.5 opacity-60 hover:opacity-100 transition-opacity"
            >
              <X size={9} />
            </button>
          </span>
        ))}

        {/* Search input */}
        <input
          className="flex-1 min-w-[80px] bg-transparent outline-none text-xs font-mono text-foreground/70 placeholder:text-foreground/20"
          placeholder={selectedIds.length === 0 ? 'Search users to assign…' : ''}
          value={search}
          onChange={e => setSearch(e.target.value)}
          onFocus={openDropdown}
        />

        {loading && <Loader2 size={12} className="animate-spin text-foreground/25 flex-shrink-0" />}
      </div>

      {dropdown}
    </div>
  );
}

// ─── Script Generator ────────────────────────────────────────────────────────

const INSTALL_DIR = '/opt/sim-agent-runtime';

function generateInstallScript(serverName: string, agentPort: string): string {
  const port = agentPort || '9200';
  const name = serverName || 'sim-node';
  const isDefaultPort = port === '9200';

  const simAgentNetworking = isDefaultPort
    ? `    network_mode: host`
    : `    ports:\n      - "${port}:9200"`;

  return `#!/bin/bash

# ─── SIM Agent Install Script ───────────────────────────────
# Server : ${name}
# Port   : ${port}${isDefaultPort ? ' (default — network_mode: host)' : ' (custom — bridge + port mapping)'}
# Run from: ${INSTALL_DIR}
# ────────────────────────────────────────────────────────────

cd ${INSTALL_DIR}

echo "📝 Writing agent.config.json..."
cat > agent.config.json << 'CONFIGEOF'
{
  "node": {
    "name": "${name}",
    "role": "worker"
  },
  "features": {
    "services": {
      "enabled": true,
      "watch": [
        "ssh",
        "docker",
        "containerd",
        "cron",
        "rsyslog"
      ]
    }
  }
}
CONFIGEOF

echo "🐳 Writing docker-compose.yml..."
cat > docker-compose.yml << 'COMPOSEEOF'
version: "3.8"

services:
  sim-agent:
    image: anhpv79/sim-agent:latest
    container_name: sim-agent
    restart: unless-stopped
    pid: host
${simAgentNetworking}
    privileged: true
    environment:
      - AGENT_API_KEY=phamtranvietanhkhoaluantotnghiep2026
      - AGENT_CONTAINER_NAME=sim-agent
    volumes:
      - ./agent.config.json:/app/config.json:ro
      - /var/run/docker.sock:/var/run/docker.sock
      - /opt:/opt
      - /etc:/etc
      - /var/log:/var/log
      - /home:/home
      - /root:/root
      - /run/systemd:/run/systemd
      - /run/dbus:/run/dbus
      - /usr/bin/systemctl:/usr/bin/systemctl
      - /usr/bin/journalctl:/usr/bin/journalctl

  node-exporter:
    image: prom/node-exporter:latest
    container_name: node-exporter
    restart: unless-stopped
    pid: host
    network_mode: host
    volumes:
      - /:/host:ro,rslave
    command:
      - '--path.rootfs=/host'

  watchtower:
    image: containrrr/watchtower
    container_name: watchtower
    restart: unless-stopped
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
    environment:
      - WATCHTOWER_POLL_INTERVAL=120
      - WATCHTOWER_CLEANUP=true
      - REMOVED
      - REPO_PASS=REMOVED
      - DOCKER_API_VERSION=1.44
    command: --include-stopped --include-restarting sim-agent
COMPOSEEOF

echo "🚀 Pulling and starting..."
sudo docker compose pull
sudo docker compose up -d

echo "--------------------------------------------------"
echo "✅ Done! Agent is running on port ${port}."
echo "   Verify: curl http://localhost:${port}/health"
echo ""
echo "ℹ️  To enable service alerts, add entries to"
echo "   ${INSTALL_DIR}/agent.config.json under"
echo "   features.services.watch, then run:"
echo "   sudo docker compose restart sim-agent"
echo "--------------------------------------------------"
`;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ServerFormModal({
  mode,
  initialData,
  onClose,
  onSuccess,
  onError,
}: Props) {
  const [form, setForm] = useState<FormState>(() => {
    if (mode === 'edit' && initialData) {
      return {
        name: initialData.name,
        ipAddress: initialData.ipAddress,
        internalIp: initialData.internalIp,
        agentPort: String(initialData.agentPort),
        role: initialData.role,
        jobName: initialData.jobName,
        isActive: initialData.isActive,
        assignedUserIds: initialData.assignments?.map(a => a.userId) ?? [],
      };
    }
    return EMPTY_FORM;
  });

  const [testStatus, setTestStatus] = useState<TestStatus>(
    mode === 'edit' ? 'success' : 'idle',
  );
  const [testMessage, setTestMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [scriptOpen, setScriptOpen] = useState(false);
  const [copiedStep, setCopiedStep] = useState<number | null>(null);
  const scriptRef = useRef<HTMLDivElement>(null);

  // Fetch active users for the picker (edit mode only)
  const { data: usersResult, isLoading: usersLoading } = useQuery({
    queryKey: ['users-picker'],
    queryFn: () => usersApi.getAll({ pageSize: 200 }),
    enabled: mode === 'edit',
    staleTime: 60_000,
  });
  const pickerUsers = usersResult?.items ?? [];

  // Close on Escape
  const overlayRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  // ── Handlers ──────────────────────────────────────────────────────────────

  function handleTestFieldChange(field: 'internalIp' | 'agentPort', value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setTestStatus('idle');
    setTestMessage('');
  }

  function handleField(field: keyof FormState, value: string | boolean) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleAssignedUsers(ids: string[]) {
    setForm(prev => ({ ...prev, assignedUserIds: ids }));
  }

  async function handleCopy(text: string, step: number) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedStep(step);
    setTimeout(() => setCopiedStep(null), 2000);
  }

  function handleDownloadScript() {
    const script = generateInstallScript(form.name, form.agentPort);
    const blob = new Blob([script], { type: 'text/x-sh' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `install-sim-agent-${form.name || 'server'}.sh`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleTestConnection() {
    const port = parseInt(form.agentPort, 10);
    if (!form.internalIp || isNaN(port)) {
      setTestStatus('error');
      setTestMessage('Please enter a valid Internal IP and port.');
      return;
    }

    setTestStatus('testing');
    setTestMessage('');
    try {
      await serversApi.testConnection(form.internalIp, port);
      setTestStatus('success');
      setTestMessage('Connection successful!');
    } catch (err: any) {
      setTestStatus('error');
      setTestMessage(err?.message ?? 'Connection failed. Check the IP address and port.');
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (testStatus !== 'success') return;

    const port = parseInt(form.agentPort, 10);
    setSubmitting(true);
    try {
      if (mode === 'create') {
        const payload: CreateServerRequest = {
          name: form.name,
          ipAddress: form.ipAddress,
          internalIp: form.internalIp,
          role: form.role,
          jobName: form.jobName,
          agentPort: port,
        };
        await serversApi.createServer(payload);
        onSuccess(`Server "${form.name}" created successfully.`);
      } else if (mode === 'edit' && initialData) {
        const payload: UpdateServerRequest = {
          id: initialData.id,
          name: form.name,
          ipAddress: form.ipAddress,
          internalIp: form.internalIp,
          role: form.role,
          jobName: form.jobName,
          agentPort: port,
          isActive: form.isActive,
          assignedUserIds: form.assignedUserIds,
        };
        await serversApi.updateServer(initialData.id, payload);
        onSuccess(`Server "${form.name}" updated successfully.`);
      }
      onClose();
    } catch (err: any) {
      onError(err?.message ?? 'Failed to save server.');
    } finally {
      setSubmitting(false);
    }
  }

  // ── Test button styling ───────────────────────────────────────────────────

  const testBtnCls = (() => {
    const base =
      'flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono font-medium border transition-all duration-150 whitespace-nowrap';
    if (testStatus === 'testing') return `${base} bg-foreground/[0.05] border-border text-foreground/50 cursor-not-allowed`;
    if (testStatus === 'success') return `${base} bg-[#34d399]/10 border-[#34d399]/25 text-[#34d399] hover:bg-[#34d399]/15`;
    if (testStatus === 'error')   return `${base} bg-[#f87171]/10 border-[#f87171]/25 text-[#f87171] hover:bg-[#f87171]/15`;
    return `${base} bg-[#38bdf8]/10 border-[#38bdf8]/25 text-[#38bdf8] hover:bg-[#38bdf8]/15`;
  })();

  const isSubmitDisabled = submitting || testStatus !== 'success';
  const title = mode === 'create' ? 'Add Server' : 'Edit Server';
  const submitLabel = mode === 'create' ? 'Create Server' : 'Save Changes';

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}
      onMouseDown={(e) => {
        if (e.target === overlayRef.current) onClose();
      }}
    >
      <div
        className="relative w-full max-w-lg rounded-xl border border-border bg-card shadow-2xl flex flex-col overflow-hidden"
        style={{ animation: 'fadeUp 0.15s ease-out', maxHeight: '90vh' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border flex-shrink-0">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-widest text-foreground/25 mb-0.5">
              Servers / {mode === 'create' ? 'New' : 'Edit'}
            </p>
            <h2 className="text-base font-semibold text-foreground/90">{title}</h2>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            title="Close"
            onClick={onClose}
            className="p-1.5 rounded-lg text-foreground/30 hover:text-foreground/70 hover:bg-muted transition-colors duration-150"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form — scrollable */}
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4 overflow-y-auto">
          {/* Name */}
          <div>
            <label className={labelCls()}>Name</label>
            <input
              className={inputCls()}
              placeholder="e.g. prod-node-01"
              value={form.name}
              onChange={(e) => handleField('name', e.target.value)}
              required
            />
          </div>

          {/* Internal IP + Port + Test */}
          <div>
            <label className={labelCls()}>Internal IP (LAN)</label>
            <div className="flex items-center gap-2">
              {/* Fused: InternalIP : Port */}
              <div className="flex flex-1 min-w-0 rounded-lg border border-border bg-muted overflow-hidden focus-within:border-[#00ffb2]/40 focus-within:bg-foreground/[0.06] focus-within:shadow-[0_0_0_3px_rgba(0,255,178,0.07)] transition-all duration-150">
                <input
                  className="flex-1 min-w-0 bg-transparent px-3 py-2 text-sm text-foreground/85 placeholder:text-foreground/20 font-mono focus:outline-none"
                  placeholder="192.168.1.x"
                  value={form.internalIp}
                  onChange={(e) => handleTestFieldChange('internalIp', e.target.value)}
                  required
                />
                <span className="flex items-center px-1 text-foreground/15 font-mono text-xs select-none shrink-0">
                  :
                </span>
                <input
                  type="number"
                  className="w-16 shrink-0 bg-transparent px-2 py-2 text-sm text-foreground/70 placeholder:text-foreground/20 font-mono text-center focus:outline-none"
                  placeholder="9200"
                  value={form.agentPort}
                  onChange={(e) => handleTestFieldChange('agentPort', e.target.value)}
                  min={1}
                  max={65535}
                  required
                />
              </div>

              {/* Test Button */}
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testStatus === 'testing'}
                className={testBtnCls}
              >
                {testStatus === 'testing' ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : testStatus === 'success' ? (
                  <CheckCircle2 size={13} />
                ) : testStatus === 'error' ? (
                  <AlertCircle size={13} />
                ) : (
                  <Network size={13} />
                )}
                {testStatus === 'testing' ? 'Testing…' : 'Test'}
              </button>
            </div>

            {/* Test result */}
            {testMessage && (
              <p
                className={`mt-1.5 text-[11px] font-mono flex items-center gap-1 ${
                  testStatus === 'success' ? 'text-[#34d399]' : 'text-[#f87171]'
                }`}
              >
                {testStatus === 'success' ? <CheckCircle2 size={11} /> : <AlertCircle size={11} />}
                {testMessage}
              </p>
            )}
            {testStatus === 'idle' && !testMessage && (
              <p className="mt-1.5 text-[11px] font-mono text-foreground/25">
                Click "Test" to verify the connection before saving.
              </p>
            )}
            {mode === 'create' && (
              <p className="mt-1.5 text-[11px] font-mono text-foreground/30">
                Agent not installed yet?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setScriptOpen(true);
                    setTimeout(() => scriptRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
                  }}
                  className="text-[#00ffb2]/70 hover:text-[#00ffb2] underline underline-offset-2 transition-colors"
                >
                  Get install script ↓
                </button>
              </p>
            )}
          </div>

          {/* Install Script — create mode only */}
          {mode === 'create' && (
            <div
              ref={scriptRef}
              className={`rounded-lg border overflow-hidden transition-colors ${
                scriptOpen && testStatus === 'error'
                  ? 'border-[#f87171]/40'
                  : 'border-border'
              }`}
            >
              {/* Header */}
              <button
                type="button"
                onClick={() => setScriptOpen((o) => !o)}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-left hover:bg-muted/50 transition-colors"
              >
                <Terminal size={13} className="text-[#00ffb2] flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-mono text-foreground/75">Agent Install Script</span>
                  {!scriptOpen && (
                    <span className="ml-2 text-[10px] font-mono text-foreground/30">
                      — haven't installed the agent yet?
                    </span>
                  )}
                </div>
                {scriptOpen
                  ? <ChevronDown size={12} className="text-foreground/40 shrink-0" />
                  : <ChevronRight size={12} className="text-foreground/40 shrink-0" />}
              </button>

              {scriptOpen && (
                <div className="border-t border-border">
                  {/* Intro */}
                  <div className="px-3 py-2.5 bg-muted/30 text-[11px] font-mono text-foreground/45 leading-relaxed">
                    SSH into <span className="text-foreground/70">{form.internalIp || 'your server'}</span> and follow
                    the steps below to install the SIM agent. The script is pre-configured for{' '}
                    <span className="text-[#00ffb2]">port {form.agentPort || '9200'}</span>
                    {form.agentPort !== '9200' && form.agentPort !== ''
                      ? ' (custom port — bridge networking will be used)'
                      : ' (default — host networking)'}
                    . Once done, come back here and click <span className="text-foreground/70">Test</span>.
                  </div>

                  <div className="divide-y divide-border">
                    {/* Step 1 */}
                    <div className="px-3 py-2.5">
                      <p className="text-[10px] font-mono text-foreground/35 uppercase tracking-widest mb-1.5">
                        Step 1 — Create the install directory
                      </p>
                      <p className="text-[10px] font-mono text-foreground/30 mb-1.5">
                        Run this on the server to create the directory and grant write access to your user.
                      </p>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 text-[11px] font-mono text-[#34d399] bg-black/20 px-2 py-1.5 rounded break-all">
                          sudo mkdir -p {INSTALL_DIR} && sudo chown $USER:$USER {INSTALL_DIR}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy(`sudo mkdir -p ${INSTALL_DIR} && sudo chown $USER:$USER ${INSTALL_DIR}`, 1)}
                          className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono shrink-0
                            border border-border text-foreground/50 hover:text-foreground/80 transition-colors"
                        >
                          {copiedStep === 1
                            ? <><CheckCircle2 size={10} className="text-[#34d399]" /> Copied</>
                            : <><Copy size={10} /> Copy</>}
                        </button>
                      </div>
                    </div>

                    {/* Step 2 */}
                    <div className="px-3 py-2.5">
                      <div className="flex items-center gap-2 mb-1.5">
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] font-mono text-foreground/35 uppercase tracking-widest">
                            Step 2 — Save the install script
                          </p>
                          <p className="text-[10px] font-mono text-foreground/30 mt-0.5">
                            Copy the script below and save it as{' '}
                            <span className="text-foreground/50">{INSTALL_DIR}/install.sh</span>{' '}
                            on the server (e.g. using <span className="text-foreground/50">nano</span> or{' '}
                            <span className="text-foreground/50">vim</span>).
                          </p>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopy(generateInstallScript(form.name, form.agentPort), 2)}
                            className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono
                              border border-border text-foreground/50 hover:text-foreground/80 transition-colors"
                          >
                            {copiedStep === 2
                              ? <><CheckCircle2 size={10} className="text-[#34d399]" /> Copied</>
                              : <><Copy size={10} /> Copy</>}
                          </button>
                          <button
                            type="button"
                            onClick={handleDownloadScript}
                            className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono
                              border border-border text-foreground/50 hover:text-foreground/80 transition-colors"
                          >
                            <Download size={10} /> .sh
                          </button>
                        </div>
                      </div>
                      <pre className="text-[10px] font-mono text-foreground/55 leading-relaxed
                        bg-black/25 px-2.5 py-2 rounded overflow-x-auto max-h-44 overflow-y-auto whitespace-pre">
                        {generateInstallScript(form.name, form.agentPort)}
                      </pre>
                    </div>

                    {/* Step 3 */}
                    <div className="px-3 py-2.5">
                      <p className="text-[10px] font-mono text-foreground/35 uppercase tracking-widest mb-1">
                        Step 3 — Run the script
                      </p>
                      <p className="text-[10px] font-mono text-foreground/30 mb-1.5">
                        This will pull the Docker images and start the agent. It may take a minute.
                      </p>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 text-[11px] font-mono text-[#38bdf8] bg-black/20 px-2 py-1.5 rounded">
                          bash {INSTALL_DIR}/install.sh
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy(`bash ${INSTALL_DIR}/install.sh`, 3)}
                          className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono shrink-0
                            border border-border text-foreground/50 hover:text-foreground/80 transition-colors"
                        >
                          {copiedStep === 3
                            ? <><CheckCircle2 size={10} className="text-[#34d399]" /> Copied</>
                            : <><Copy size={10} /> Copy</>}
                        </button>
                      </div>
                    </div>

                    {/* Step 4 */}
                    <div className="px-3 py-2.5 bg-muted/20">
                      <p className="text-[10px] font-mono text-foreground/35 uppercase tracking-widest mb-1">
                        Step 4 — Verify &amp; come back
                      </p>
                      <p className="text-[10px] font-mono text-foreground/40 leading-relaxed">
                        Once the script finishes, verify the agent is running with:{' '}
                        <code className="text-[#00ffb2]">
                          curl http://localhost:{form.agentPort || '9200'}/health
                        </code>
                        <br />
                        Then return here and click <span className="text-foreground/60">Test</span> to confirm the connection.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Public IP */}
          <div>
            <label className={labelCls()}>Public IP</label>
            <input
              className={inputCls()}
              placeholder="203.x.x.x"
              value={form.ipAddress}
              onChange={(e) => handleField('ipAddress', e.target.value)}
              required
            />
          </div>

          {/* Role */}
          <div>
            <label htmlFor="server-role" className={labelCls()}>Role</label>
            <select
              id="server-role"
              className={inputCls('appearance-none')}
              value={form.role}
              onChange={(e) => handleField('role', e.target.value)}
              required
            >
              <option value="" disabled className="bg-popover">
                Select role…
              </option>
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r} className="bg-popover">
                  {r}
                </option>
              ))}
              {form.role && !ROLE_OPTIONS.includes(form.role) && (
                <option value={form.role} className="bg-popover">
                  {form.role}
                </option>
              )}
            </select>
          </div>

          {/* Job Name */}
          <div>
            <label className={labelCls()}>Job Name</label>
            <input
              className={inputCls()}
              placeholder="e.g. monitor-node"
              value={form.jobName}
              onChange={(e) => handleField('jobName', e.target.value)}
              required
            />
          </div>

          {/* Edit-only fields */}
          {mode === 'edit' && (
            <>
              {/* Is Active */}
              <div className="flex items-center justify-between py-1">
                <span className={labelCls() + ' mb-0'}>Active</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.isActive as boolean}
                  aria-label="Toggle active status"
                  title={form.isActive ? 'Active — click to deactivate' : 'Inactive — click to activate'}
                  onClick={() => handleField('isActive', !form.isActive)}
                  className={`relative w-10 h-5 rounded-full border transition-all duration-200 ${
                    form.isActive
                      ? 'bg-[#00ffb2]/20 border-[#00ffb2]/40'
                      : 'bg-foreground/[0.05] border-foreground/[0.10]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-4 h-4 rounded-full transition-all duration-200 ${
                      form.isActive ? 'left-5 bg-[#00ffb2]' : 'left-0.5 bg-foreground/30'
                    }`}
                  />
                </button>
              </div>

              {/* Assigned Users */}
              <div>
                <label className={labelCls()}>
                  Assigned Users
                  {form.assignedUserIds.length > 0 && (
                    <span className="ml-2 normal-case tracking-normal text-foreground/40">
                      ({form.assignedUserIds.length} selected)
                    </span>
                  )}
                </label>
                <UserPicker
                  selectedIds={form.assignedUserIds}
                  users={pickerUsers}
                  loading={usersLoading}
                  onChange={handleAssignedUsers}
                  fallbackAssignments={initialData?.assignments}
                />
              </div>
            </>
          )}

          {/* Divider */}
          <div className="border-t border-border" />

          {/* Footer actions */}
          <div className="flex items-center justify-between pt-1">
            {testStatus !== 'success' ? (
              <p className="text-[11px] font-mono text-foreground/25 flex items-center gap-1">
                <AlertCircle size={11} className="text-[#f87171]/60" />
                Test the connection first to enable the save button.
              </p>
            ) : (
              <span />
            )}

            <div className="flex gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-sm font-mono text-foreground/40 border border-border hover:text-foreground/70 hover:bg-muted transition-all duration-150"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitDisabled}
                title={
                  testStatus !== 'success'
                    ? 'Please test the connection successfully before saving.'
                    : undefined
                }
                className={`px-4 py-2 rounded-lg text-sm font-mono font-medium transition-all duration-150 flex items-center gap-2 ${
                  isSubmitDisabled
                    ? 'bg-[#00ffb2]/20 text-[#060a08]/40 cursor-not-allowed opacity-40'
                    : 'bg-[#00ffb2] text-[#060a08] hover:bg-[#00e6a0] shadow-[0_0_16px_rgba(0,255,178,0.15)] hover:shadow-[0_0_24px_rgba(0,255,178,0.28)] active:scale-[0.98]'
                }`}
              >
                {submitting && <Loader2 size={14} className="animate-spin" />}
                {submitLabel}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
