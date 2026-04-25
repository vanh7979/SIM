import { useEffect, useRef, useState, useCallback } from 'react';
import {
  HubConnectionBuilder,
  type HubConnection,
  HttpTransportType,
  LogLevel,
  HubConnectionState,
} from '@microsoft/signalr';
import { useAuthStore } from '@/store/authStore';

export type TerminalStatus = 'idle' | 'connecting' | 'ready' | 'error' | 'closed';

export interface TerminalLine {
  id: number;
  text: string;
  type: 'output' | 'error' | 'system';
}

const HUB_URL = `${import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8081'}/hubs/terminal`;

// Strip ANSI / VT escape sequences
const ANSI_RE = /[\u001b\u009b][\[\]()#;?]*(?:(?:(?:(?:;[-a-zA-Z\d\/#&.:=?%@~_+]*)*|[a-zA-Z\d]+(?:;[-a-zA-Z\d\/#&.:=?%@~_+]*)*)?\u0007)|(?:(?:\d{1,4}(?:;\d{0,4})*)?[\dA-PR-TZcf-ntqry=><~]))/g;

function stripAnsi(str: string): string {
  return str.replace(ANSI_RE, '');
}

// Simulate \r (carriage return) overwrite: each \r moves cursor to col 0, next chars overwrite
function resolveCarriageReturns(line: string): string {
  if (!line.includes('\r')) return line;
  const parts = line.split('\r');
  let current = parts[0];
  for (let i = 1; i < parts.length; i++) {
    const seg = parts[i];
    current = seg.length >= current.length ? seg : seg + current.slice(seg.length);
  }
  return current;
}

// When ANSI cursor-movement sequences are stripped, two shell prompts can end up
// concatenated on one line (e.g. "oot@host: /root@host:/# "). Detect by finding
// the pattern user@host: appearing more than once and keep only the last occurrence.
const HOST_PROMPT_RE = /\w+@[\w.-]+:/g;
function deduplicatePrompt(line: string): string {
  const matches = [...line.matchAll(HOST_PROMPT_RE)];
  if (matches.length >= 2) return line.slice(matches[matches.length - 1].index!);
  return line;
}

// Suppress common shell init noise that pollutes the terminal view
const SHELL_NOISE_RE = /bash:\s*(cannot set terminal process group|no job control in this shell)/i;

function isShellNoise(line: string): boolean {
  return SHELL_NOISE_RE.test(line);
}

export function useTerminal(serverId: string) {
  const token              = useAuthStore(s => s.token);
  const connRef            = useRef<HubConnection | null>(null);
  const connectingRef      = useRef(false);
  const manualDisconnectRef = useRef(false);
  const [status, setStatus] = useState<TerminalStatus>('idle');
  const [lines,  setLines]  = useState<TerminalLine[]>([]);
  const lineId = useRef(0);

  const pushLine = useCallback((text: string, type: TerminalLine['type'] = 'output') => {
    setLines(prev => [...prev, { id: lineId.current++, text, type }]);
  }, []);

  const connect = useCallback(async () => {
    if (!serverId) return;
    if (connectingRef.current) return;
    // StrictMode guard: don't interrupt a mid-negotiate connection
    if (connRef.current?.state === HubConnectionState.Connecting) return;

    connectingRef.current = true;

    // Stop any stale connection before creating a new one
    if (connRef.current) {
      await connRef.current.stop().catch(() => {});
      connRef.current = null;
    }

    setStatus('connecting');
    pushLine('Connecting to terminal…', 'system');

    const conn = new HubConnectionBuilder()
      .withUrl(HUB_URL, {
        transport: HttpTransportType.WebSockets,
        skipNegotiation: true,
        accessTokenFactory: () => useAuthStore.getState().token ?? '',
      })
      .configureLogging(LogLevel.Warning)
      .withAutomaticReconnect([0, 2000, 5000])
      .build();

    conn.on('TerminalReady',         () => { setStatus('ready'); pushLine('Terminal ready.', 'system'); });
    conn.on('TerminalError',         (msg: string) => { setStatus('error'); pushLine(`Error: ${msg}`, 'error'); });
    const pushOutput = (out: string) => {
      stripAnsi(out)
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map(resolveCarriageReturns)
        .map(deduplicatePrompt)
        .forEach(l => { if (!isShellNoise(l)) pushLine(l); });
    };
    conn.on('ReceiveTerminalOutput', pushOutput);
    // Aliases for BE casing variations
    conn.on('receiveTerminalOutput', pushOutput);
    conn.on('terminalOutput',        pushOutput);
    conn.on('TerminalClosed', () => {
      if (manualDisconnectRef.current) return;
      setStatus('closed');
      pushLine('Connection closed by server.', 'system');
    });
    conn.onreconnecting(() => pushLine('Reconnecting…', 'system'));
    conn.onreconnected(() => pushLine('Reconnected.', 'system'));
    connRef.current = conn;

    try {
      await conn.start();
      await conn.invoke('ConnectTerminal', serverId);
      // Wake up PTY output stream
      await conn.invoke('SendInput', '\r');
    } catch (err) {
      setStatus('error');
      pushLine(`Connection failed: ${(err as Error).message}`, 'error');
    } finally {
      connectingRef.current = false;
    }
  }, [token, serverId, pushLine]);

  const sendInput = useCallback(async (input: string) => {
    if (connRef.current?.state !== HubConnectionState.Connected) return;
    const isControlChar = input.length === 1 && input.charCodeAt(0) < 32;
    if (!isControlChar) pushLine(`$ ${input}`, 'system');
    await connRef.current.invoke('SendInput', isControlChar ? input : input + '\r');
  }, [pushLine]);

  const resize = useCallback(async (rows: number, cols: number) => {
    if (connRef.current?.state !== HubConnectionState.Connected) return;
    await connRef.current.invoke('ResizeTerminal', rows, cols);
  }, []);

  const disconnect = useCallback(async () => {
    manualDisconnectRef.current = true;
    await connRef.current?.stop();
    setStatus('closed');
    pushLine('Session closed.', 'system');
    setTimeout(() => { manualDisconnectRef.current = false; }, 0);
  }, [pushLine]);

  const clearLines = useCallback(() => setLines([]), []);

  // Cleanup on unmount — also reset guard so re-mount can connect cleanly
  useEffect(() => {
    return () => {
      connectingRef.current = false;
      connRef.current?.stop().catch(() => {});
      connRef.current = null;
    };
  }, []);

  return { status, lines, connect, sendInput, resize, disconnect, clearLines };
}
