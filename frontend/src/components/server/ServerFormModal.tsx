import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CheckCircle2,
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
  const [dropPos, setDropPos] = useState<{ top: number; left: number; width: number; maxHeight: number }>({ top: 0, left: 0, width: 0, maxHeight: 200 });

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
      const maxH = 200;
      const gap = 4;
      const spaceBelow = window.innerHeight - rect.bottom - gap;
      const spaceAbove = rect.top - gap;

      if (spaceBelow >= maxH || spaceBelow >= spaceAbove) {
        setDropPos({ top: rect.bottom + gap, left: rect.left, width: rect.width, maxHeight: Math.min(maxH, spaceBelow) });
      } else {
        const h = Math.min(maxH, spaceAbove);
        setDropPos({ top: rect.top - gap - h, left: rect.left, width: rect.width, maxHeight: h });
      }
    }
    setOpen(true);
  };

  const filtered = users.filter(u =>
    u.fullName.toLowerCase().includes(search.toLowerCase()) ||
    u.username.toLowerCase().includes(search.toLowerCase())
  );

  // Show chips: prefer pickerUsers list, fall back to server assignments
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
      style={{ position: 'fixed', top: dropPos.top, left: dropPos.left, width: dropPos.width, maxHeight: dropPos.maxHeight, zIndex: 9999 }}
      onWheel={e => e.stopPropagation()}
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

function getNodeJobName(jn: string): string {
  if (jn.startsWith('sim-agent_')) return 'node_' + jn.slice(10);
  return jn ? 'node_' + jn : '';
}

function generateInstallScript(jobName = ''): string {
  return `#!/bin/bash

# ════════════════════════════════════════════════════════════
#   SIM Agent Installer
#   Run from: ${INSTALL_DIR}
# ════════════════════════════════════════════════════════════

set -e
cd "${INSTALL_DIR}"

# ── Question 1: SIM Agent port ───────────────────────────────
echo ""
echo "  [1/2] Which port should the SIM agent listen on?"
echo "        Press Enter to use the default (9200),"
echo "        or type a different port if 9200 is already in use."
echo ""
read -rp "        Agent port [9200]: " INPUT_PORT
AGENT_PORT="\${INPUT_PORT:-9200}"

if [ "\$AGENT_PORT" = "9200" ]; then
  echo "        → Port 9200. Using host networking."
else
  echo "        → Port \$AGENT_PORT. Using bridge networking (\$AGENT_PORT → 9200)."
fi

# ── Question 2: node-exporter ────────────────────────────────
echo ""
echo "  [2/2] Is node-exporter already running on this server? [y/N]"
echo ""
read -rp "        Already running? [y/N]: " NODEX_ANSWER
case "\$NODEX_ANSWER" in
  [yY][eE][sS]|[yY])
    SKIP_NODEX=true
    echo "        → Skipping node-exporter."
    ;;
  *)
    SKIP_NODEX=false
    echo ""
    echo "        Which port should node-exporter listen on?"
    echo "        Press Enter to use the default (9100),"
    echo "        or type a different port if 9100 is already in use."
    echo ""
    read -rp "        node-exporter port [9100]: " INPUT_NODEX_PORT
    NODEX_PORT="\${INPUT_NODEX_PORT:-9100}"
    if [ "\$NODEX_PORT" = "9100" ]; then
      echo "        → Port 9100 (default)."
    else
      echo "        → Port \$NODEX_PORT (--web.listen-address=:\$NODEX_PORT)."
    fi
    ;;
esac
echo ""

# ── Write agent.config.json ──────────────────────────────────
echo "📝 Writing agent.config.json..."
NODE_NAME=\$(hostname)
cat > agent.config.json << EOF
{
  "node": {
    "name": "\$NODE_NAME",
    "role": "worker"
  }
}
EOF
echo "   ✔ Written. To enable service alerts, edit this file and add"
echo "     a features.services block, then restart: sudo docker compose restart sim-agent"
echo ""

# ── Write docker-compose.yml (built in parts) ────────────────
echo "🐳 Writing docker-compose.yml..."

# Header + sim-agent (networking depends on port)
if [ "\$AGENT_PORT" = "9200" ]; then
cat > docker-compose.yml << 'SIMEOF'
version: "3.8"

services:
  sim-agent:
    image: anhpv79/sim-agent:latest
    container_name: sim-agent
    restart: unless-stopped
    pid: host
    network_mode: host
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
SIMEOF
else
cat > docker-compose.yml << SIMEOF
version: "3.8"

services:
  sim-agent:
    image: anhpv79/sim-agent:latest
    container_name: sim-agent
    restart: unless-stopped
    pid: host
    ports:
      - "\$AGENT_PORT:9200"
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
SIMEOF
fi

# Append node-exporter if not already running
if [ "\$SKIP_NODEX" = false ]; then
  if [ "\$NODEX_PORT" = "9100" ]; then
cat >> docker-compose.yml << 'NODEXEOF'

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
NODEXEOF
  else
cat >> docker-compose.yml << NODEXEOF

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
      - '--web.listen-address=:\$NODEX_PORT'
NODEXEOF
  fi
fi

# Always append watchtower
cat >> docker-compose.yml << 'WATCHEOF'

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
WATCHEOF

echo "   ✔ docker-compose.yml written."
echo ""

# ── Pull & start ─────────────────────────────────────────────
echo "🚀 Pulling images and starting containers..."
sudo docker compose pull
sudo docker compose up -d

echo ""
echo "════════════════════════════════════════════════════════"
echo "  ✅ Done! SIM Agent is running on port \$AGENT_PORT."
echo ""
echo "  Verify:  curl http://localhost:\$AGENT_PORT/health"
echo ""
echo "  ⚠  Use port \$AGENT_PORT when adding this server"
echo "     in the SIM dashboard."
echo "════════════════════════════════════════════════════════"

SERVER_IP=\$(hostname -I | awk '{print \$1}')
echo ""
echo "────────────────────────────────────────────────────────"
echo "  📋 Next: Register in Prometheus"
echo ""
echo "  On the central monitoring server, edit:"
echo "    /etc/prometheus/prometheus.yml"
echo ""
echo "  Add under scrape_configs:"
echo ""
echo "    - job_name: '${jobName || 'sim-agent_\$NODE_NAME'}'"
echo "      static_configs:"
echo "        - targets: ['\$SERVER_IP:\$AGENT_PORT']"
if [ "\$SKIP_NODEX" = false ]; then
echo ""
echo "    - job_name: '${getNodeJobName(jobName) || 'node_\$NODE_NAME'}'"
echo "      static_configs:"
echo "        - targets: ['\$SERVER_IP:\$NODEX_PORT']"
fi
echo ""
echo "  Then reload:"
echo "    curl -X POST http://localhost:9090/-/reload"
echo "  or: sudo systemctl reload prometheus"
echo "────────────────────────────────────────────────────────"
`;
}

// ─── Agent Install Overlay ────────────────────────────────────────────────────

function AgentInstallOverlay({
  serverIp,
  jobName,
  onClose,
}: {
  serverIp: string;
  jobName: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState<number | null>(null);

  async function copy(text: string, step: number) {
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
    setCopied(step);
    setTimeout(() => setCopied(null), 2000);
  }

  function download() {
    const blob = new Blob([generateInstallScript(jobName)], { type: 'text/x-sh' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'install-sim-agent.sh';
    a.click();
    URL.revokeObjectURL(url);
  }

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const mkdirCmd = `sudo mkdir -p ${INSTALL_DIR} && sudo chown $USER:$USER ${INSTALL_DIR}`;
  const runCmd = `bash ${INSTALL_DIR}/install.sh`;

  function CopyBtn({ text, step }: { text: string; step: number }) {
    return (
      <button
        type="button"
        onClick={() => copy(text, step)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono border border-border text-foreground/45 hover:text-foreground/80 hover:bg-muted/60 transition-colors shrink-0"
      >
        {copied === step
          ? <><CheckCircle2 size={11} className="text-[#34d399]" /> Copied</>
          : <><Copy size={11} /> Copy</>}
      </button>
    );
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6"
      style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(6px)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-3xl rounded-2xl border border-border bg-card shadow-2xl flex flex-col"
        style={{ height: '92vh', animation: 'fadeUp 0.15s ease-out' }}
      >
        {/* ── Header ── */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border flex-shrink-0">
          <div className="p-2 rounded-lg bg-[#00ffb2]/10 border border-[#00ffb2]/20 flex-shrink-0">
            <Terminal size={15} className="text-[#00ffb2]" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-widest text-foreground/25 mb-0.5">Setup / Agent</p>
            <h2 className="text-base font-semibold text-foreground/90">Agent Install Guide</h2>
          </div>
          {serverIp && (
            <span className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-muted border border-border text-[11px] font-mono text-foreground/45">
              <Network size={10} />
              {serverIp}
            </span>
          )}
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-foreground/30 hover:text-foreground/70 hover:bg-muted transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* ── Subtitle ── */}
        <div className="px-5 py-2.5 bg-muted/30 border-b border-border flex-shrink-0">
          <p className="text-[11px] font-mono text-foreground/40 leading-relaxed">
            SSH into{' '}
            <span className="text-foreground/70 px-1.5 py-0.5 rounded bg-muted font-medium">
              {serverIp || 'your server'}
            </span>{' '}
            and follow the steps below. The script will ask which port to use — enter that same port in the{' '}
            <span className="text-foreground/55">Internal IP : Port</span> field, then click Test.
          </p>
        </div>

        {/* ── Steps — scrollable ── */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">

          {/* Step 1 */}
          <div className="rounded-xl border border-border overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3 bg-muted/40 border-b border-border">
              <span className="w-6 h-6 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-500 text-[11px] font-mono font-bold flex items-center justify-center flex-shrink-0">
                1
              </span>
              <div>
                <p className="text-[12px] font-mono font-medium text-foreground/80">Create install directory</p>
                <p className="text-[10px] font-mono text-foreground/35 mt-0.5">
                  Run on the server to create the working directory and grant write access.
                </p>
              </div>
            </div>
            <div className="px-4 py-3 flex items-center gap-2">
              <code className="flex-1 text-[11.5px] font-mono text-emerald-600 dark:text-[#34d399] bg-muted px-3 py-2 rounded-lg break-all leading-relaxed">
                {mkdirCmd}
              </code>
              <CopyBtn text={mkdirCmd} step={1} />
            </div>
          </div>

          {/* Step 2 */}
          <div className="rounded-xl border border-border overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3 bg-muted/40 border-b border-border">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-6 h-6 rounded-full bg-sky-500/15 border border-sky-500/25 text-sky-400 text-[11px] font-mono font-bold flex items-center justify-center flex-shrink-0">
                  2
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-mono font-medium text-foreground/80">Save the install script</p>
                  <p className="text-[10px] font-mono text-foreground/35 mt-0.5">
                    Copy the script below and save it as{' '}
                    <span className="text-foreground/55">{INSTALL_DIR}/install.sh</span> on the server (nano or vim).
                  </p>
                </div>
              </div>
              <div className="flex gap-1.5 shrink-0">
                <CopyBtn text={generateInstallScript(jobName)} step={2} />
                <button
                  type="button"
                  onClick={download}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono border border-border text-foreground/45 hover:text-foreground/80 hover:bg-muted/60 transition-colors"
                >
                  <Download size={11} /> .sh
                </button>
              </div>
            </div>
            <div className="px-4 py-3">
              <pre className="text-[10.5px] font-mono text-foreground/55 leading-relaxed bg-muted px-3 py-3 rounded-lg overflow-x-auto max-h-60 overflow-y-auto whitespace-pre border border-border/60">
                {generateInstallScript(jobName)}
              </pre>
            </div>
          </div>

          {/* Step 3 */}
          <div className="rounded-xl border border-border overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3 bg-muted/40 border-b border-border">
              <span className="w-6 h-6 rounded-full bg-violet-500/15 border border-violet-500/25 text-violet-400 text-[11px] font-mono font-bold flex items-center justify-center flex-shrink-0">
                3
              </span>
              <div>
                <p className="text-[12px] font-mono font-medium text-foreground/80">Run the script</p>
                <p className="text-[10px] font-mono text-foreground/35 mt-0.5">
                  Pulls Docker images and starts the agent. May take 1–2 minutes.
                </p>
              </div>
            </div>
            <div className="px-4 py-3 flex items-center gap-2">
              <code className="flex-1 text-[11.5px] font-mono text-sky-600 dark:text-[#38bdf8] bg-muted px-3 py-2 rounded-lg">
                {runCmd}
              </code>
              <CopyBtn text={runCmd} step={3} />
            </div>
          </div>

          {/* Step 4 */}
          {(() => {
            const agentJob  = jobName || 'sim-agent_<hostname>';
            const nodeJob   = jobName ? getNodeJobName(jobName) : 'node_<hostname>';
            const agentPort = '9200';
            const ip        = serverIp || 'YOUR_SERVER_IP';
            const copyText  =
              `  - job_name: '${agentJob}'\n    static_configs:\n      - targets: ['${ip}:${agentPort}']\n\n  - job_name: '${nodeJob}'\n    static_configs:\n      - targets: ['${ip}:9100']`;
            return (
              <div className="rounded-xl border border-[#38bdf8]/20 overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-4 py-3 bg-sky-500/[0.04] border-b border-[#38bdf8]/20">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-[#38bdf8]/15 border border-[#38bdf8]/25 text-[#38bdf8] text-[11px] font-mono font-bold flex items-center justify-center flex-shrink-0">
                      4
                    </span>
                    <div>
                      <p className="text-[12px] font-mono font-medium text-foreground/80">Register in Prometheus</p>
                      <p className="text-[10px] font-mono text-foreground/35 mt-0.5">
                        On the central server, paste into <span className="text-foreground/50">/etc/prometheus/prometheus.yml</span>{' '}
                        under <span className="text-foreground/50">scrape_configs</span>.
                      </p>
                    </div>
                  </div>
                  <CopyBtn text={copyText} step={4} />
                </div>
                <div className="px-4 py-3 space-y-2">
                  {!jobName && (
                    <p className="text-[10px] font-mono text-amber-500/60 flex items-center gap-1 mb-2">
                      <AlertCircle size={10} />
                      Fill in Job Name in the form to auto-populate the job_name here.
                    </p>
                  )}
                  {/* Agent job */}
                  <p className="text-[10px] font-mono text-foreground/30 uppercase tracking-widest">SIM Agent</p>
                  <pre className="text-[11.5px] font-mono leading-relaxed bg-muted px-3 py-2.5 rounded-lg border border-border/60">
                    <span className="text-foreground/35">  - </span>
                    <span className="text-[#38bdf8]/60">job_name</span>
                    <span className="text-foreground/35">: </span>
                    <span className="text-[#34d399]">'{agentJob}'</span>
                    {'\n'}
                    <span className="text-foreground/35">    static_configs:</span>
                    {'\n'}
                    <span className="text-foreground/35">      - targets: ['</span>
                    <span className="text-amber-400/80">{ip}</span>
                    <span className="text-foreground/35">:{agentPort}']</span>
                  </pre>
                  {/* Node-exporter job */}
                  <p className="text-[10px] font-mono text-foreground/30 uppercase tracking-widest pt-1">node-exporter (if installed)</p>
                  <pre className="text-[11.5px] font-mono leading-relaxed bg-muted px-3 py-2.5 rounded-lg border border-border/60">
                    <span className="text-foreground/35">  - </span>
                    <span className="text-[#38bdf8]/60">job_name</span>
                    <span className="text-foreground/35">: </span>
                    <span className="text-[#34d399]">'{nodeJob}'</span>
                    {'\n'}
                    <span className="text-foreground/35">    static_configs:</span>
                    {'\n'}
                    <span className="text-foreground/35">      - targets: ['</span>
                    <span className="text-amber-400/80">{ip}</span>
                    <span className="text-foreground/35">:9100']</span>
                  </pre>
                  <p className="text-[10px] font-mono text-foreground/30 pt-1">
                    Reload:{' '}
                    <code className="text-foreground/45">curl -X POST http://localhost:9090/-/reload</code>
                  </p>
                </div>
              </div>
            );
          })()}

          {/* Done */}
          <div className="rounded-xl border border-[#00ffb2]/15 bg-[#00ffb2]/[0.03] px-4 py-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 size={14} className="text-[#00ffb2]/60 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-[12px] font-mono font-medium text-foreground/70 mb-0.5">Verify &amp; come back</p>
                <p className="text-[11px] font-mono text-foreground/40 leading-relaxed">
                  Check the agent is running:{' '}
                  <code className="text-emerald-600 dark:text-[#00ffb2]/80">curl http://localhost:&lt;port&gt;/health</code>
                  <br />
                  Then enter the port in the form above and click{' '}
                  <span className="text-foreground/65 font-medium">Test</span> to verify the connection.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ── Footer ── */}
        <div className="px-5 py-3 border-t border-border bg-muted/20 flex items-center justify-between flex-shrink-0">
          <p className="text-[10px] font-mono text-foreground/25">
            The script interactively configures port and node-exporter — no manual edits needed.
          </p>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-mono border border-border text-foreground/50 hover:text-foreground/80 hover:bg-muted transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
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
  const [installOpen, setInstallOpen] = useState(false);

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
                  onClick={() => setInstallOpen(true)}
                  className="text-[#00ffb2]/70 hover:text-[#00ffb2] underline underline-offset-2 transition-colors"
                >
                  View install guide ↗
                </button>
              </p>
            )}
          </div>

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
              placeholder="e.g. sim-agent_225"
              value={form.jobName}
              onChange={(e) => handleField('jobName', e.target.value)}
              required
            />
            <p className="mt-1.5 text-[11px] font-mono text-foreground/30 leading-relaxed">
              Use the <code className="text-foreground/45">job_name: &apos;sim-agent_...&apos;</code> value
              from your central server&apos;s <code className="text-foreground/45">prometheus.yml</code>.
            </p>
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

      {installOpen && (
        <AgentInstallOverlay
          serverIp={form.internalIp}
          jobName={form.jobName}
          onClose={() => setInstallOpen(false)}
        />
      )}
    </div>
  );
}
