import { useState, useRef, useEffect, type KeyboardEvent } from 'react';
import { Play, Square, Loader2, ChevronRight, Trash2 } from 'lucide-react';
import { useUiStore, resolveTheme } from '@/store/uiStore';
import type { TerminalStatus, TerminalLine } from '@/hooks/useTerminal';

/* ─── Theme-aware status config ─────────────────────────────────────────── */
const STATUS_CFG: Record<TerminalStatus, { label: string; textCls: string; dotCls: string }> = {
  idle:       { label: 'idle',        textCls: 'text-slate-400 dark:text-zinc-500',   dotCls: 'bg-slate-400 dark:bg-zinc-600' },
  connecting: { label: 'connecting…', textCls: 'text-amber-600 dark:text-amber-400',  dotCls: 'bg-amber-500 dark:bg-amber-400 animate-pulse' },
  ready:      { label: 'connected',   textCls: 'text-emerald-600 dark:text-emerald-400', dotCls: 'bg-emerald-500 dark:bg-emerald-400' },
  error:      { label: 'error',       textCls: 'text-red-600 dark:text-red-400',      dotCls: 'bg-red-500 dark:bg-red-400' },
  closed:     { label: 'closed',      textCls: 'text-slate-400 dark:text-zinc-500',   dotCls: 'bg-slate-400 dark:bg-zinc-600' },
};

/* ─── Line type → theme-aware Tailwind class ─────────────────────────────── */
const LINE_CLS: Record<TerminalLine['type'], string> = {
  output: 'text-slate-800 dark:text-gray-300',
  system: 'text-emerald-700 dark:text-emerald-400',
  error:  'text-red-600 dark:text-red-400',
};

/* ─── WsStatusBadge (exported for use in ServerWorkspace) ─────────────────── */
export function WsStatusBadge({ status }: { status: TerminalStatus }) {
  const { label, textCls, dotCls } = STATUS_CFG[status];
  return (
    <div className={`flex items-center gap-1.5 text-xs font-mono ${textCls}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${dotCls}`} />
      {label}
    </div>
  );
}

/* ─── Props ──────────────────────────────────────────────────────────────── */
interface Props {
  status: TerminalStatus;
  lines: TerminalLine[];
  onConnect: () => void;
  onSend: (input: string) => void;
  onClear: () => void;
  onDisconnect: () => void;
}

export default function TerminalPane({ status, lines, onConnect, onSend, onClear, onDisconnect }: Props) {
  const [input, setInput]     = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef  = useRef<HTMLInputElement>(null);
  const isReady   = status === 'ready';

  const theme    = useUiStore((s) => s.theme);
  const isDark   = resolveTheme(theme) === 'dark';

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [lines]);

  const submit = () => {
    const cmd = input.trim();
    if (!cmd || !isReady) return;
    setHistory(h => [cmd, ...h].slice(0, 100));
    setHistIdx(-1);
    onSend(cmd);
    setInput('');
  };

  const sendCtrlC = () => { if (isReady) onSend('\x03'); };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter')  { submit(); return; }
    if (e.key === 'c' && e.ctrlKey) { e.preventDefault(); sendCtrlC(); return; }
    if (e.key === 'ArrowUp') {
      const i = Math.min(histIdx + 1, history.length - 1);
      setHistIdx(i); setInput(history[i] ?? ''); e.preventDefault();
    }
    if (e.key === 'ArrowDown') {
      const i = Math.max(histIdx - 1, -1);
      setHistIdx(i); setInput(i === -1 ? '' : history[i]); e.preventDefault();
    }
  };

  /* ── CSS-var-based palette to avoid Tailwind purge issues with dynamic values */
  const bg      = isDark ? '#09090b' : '#fafafa';      /* zinc-950 / near-white */
  const bgChrome = isDark ? '#18181b' : '#ffffff';     /* zinc-900 / white */
  const border  = isDark ? '#27272a' : '#e2e8f0';      /* zinc-800 / slate-200 */
  const divider = isDark ? '#3f3f46' : '#cbd5e1';      /* zinc-700 / slate-300 */
  const promptColor = isDark ? '#34d399' : '#059669';  /* emerald-400 / emerald-600 */
  const inputText   = isDark ? '#e4e4e7' : '#1e293b';  /* zinc-200 / slate-800 */
  const placeholder = isDark ? '#52525b' : '#94a3b8';  /* zinc-600 / slate-400 */
  const idleHint    = isDark ? '#52525b' : '#94a3b8';

  return (
    <div className="flex flex-col flex-1 min-h-0" style={{ background: bg }}>

      {/* ── Mac-style window chrome ── */}
      <div
        className="flex items-center justify-between px-4 py-2.5 flex-shrink-0 border-b"
        style={{ background: bgChrome, borderColor: border }}
      >
        {/* Left — traffic lights + title */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-red-500/80" />
            <span className="w-3 h-3 rounded-full bg-amber-400/80" />
            <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
          </div>
          <div className="h-3.5 w-px" style={{ background: divider }} />
          <span className="text-sm font-mono select-none" style={{ color: placeholder }}>bash</span>
          <WsStatusBadge status={status} />
        </div>

        {/* Right — controls */}
        <div className="flex items-center gap-1.5">
          {(status === 'idle' || status === 'closed' || status === 'error') && (
            <button
              type="button"
              onClick={onConnect}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono cursor-pointer
                         bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400
                         hover:bg-emerald-500/20 hover:border-emerald-500/40 transition-colors"
            >
              <Play size={11} strokeWidth={2.5} /> Connect
            </button>
          )}
          {status === 'connecting' && (
            <span className="flex items-center gap-1.5 text-xs font-mono text-amber-600 dark:text-amber-400">
              <Loader2 size={11} className="animate-spin" /> Connecting…
            </span>
          )}
          {status === 'ready' && (
            <button
              type="button"
              onClick={onDisconnect}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono cursor-pointer
                         bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-400
                         hover:bg-red-500/20 hover:border-red-500/40 transition-colors"
            >
              <Square size={11} strokeWidth={2.5} /> Disconnect
            </button>
          )}
          {isReady && (
            <button
              type="button"
              onClick={sendCtrlC}
              title="Send Ctrl+C (interrupt)"
              className="px-2.5 py-1.5 rounded-md text-xs font-mono cursor-pointer
                         bg-amber-500/10 border border-amber-500/25 text-amber-600 dark:text-amber-400
                         hover:bg-amber-500/20 transition-colors"
            >
              ^C
            </button>
          )}
          <button
            type="button"
            onClick={onClear}
            title="Clear output"
            className="flex items-center justify-center w-7 h-7 rounded-md cursor-pointer transition-colors"
            style={{ border: `1px solid ${border}`, color: placeholder }}
            onMouseOver={e => {
              (e.currentTarget as HTMLButtonElement).style.color = inputText;
              (e.currentTarget as HTMLButtonElement).style.borderColor = divider;
            }}
            onMouseOut={e => {
              (e.currentTarget as HTMLButtonElement).style.color = placeholder;
              (e.currentTarget as HTMLButtonElement).style.borderColor = border;
            }}
          >
            <Trash2 size={12} strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* ── Output area ── */}
      <div
        className="flex-1 overflow-y-auto px-5 py-4 cursor-text term-scrollbar"
        style={{ background: bg }}
        onClick={() => inputRef.current?.focus()}
      >
        {lines.length === 0 && (
          <p className="font-mono text-sm pt-1 select-none" style={{ color: idleHint }}>
            {status === 'idle' ? '// Press Connect to start a terminal session.' : '// Waiting for output…'}
          </p>
        )}
        {lines.map(line => (
          <div
            key={line.id}
            className={`font-mono text-sm leading-relaxed whitespace-pre-wrap break-all ${LINE_CLS[line.type]}`}
          >
            {line.text}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* ── Input row ── */}
      <div
        className="flex items-center gap-3 px-5 py-3 flex-shrink-0 border-t"
        style={{ background: bgChrome, borderColor: border }}
      >
        <span className="font-mono text-sm select-none flex-shrink-0" style={{ color: promptColor }}>$</span>
        <input
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={!isReady}
          placeholder={isReady ? 'Type a command…   ↑↓ history' : 'Not connected'}
          style={{
            color: inputText,
            caretColor: promptColor,
          }}
          className="flex-1 bg-transparent border-none outline-none font-mono text-sm
                     disabled:opacity-30 disabled:cursor-not-allowed"
        />
        {input && isReady && (
          <button
            type="button"
            title="Run command"
            aria-label="Run command"
            onClick={submit}
            style={{ color: promptColor }}
            className="flex-shrink-0 transition-colors opacity-70 hover:opacity-100"
          >
            <ChevronRight size={16} strokeWidth={2} />
          </button>
        )}
      </div>

    </div>
  );
}
