import { useState, useMemo, useCallback, useEffect, useRef, Component } from 'react';
import type { ReactNode, ErrorInfo } from 'react';
import { Save, Loader2, X, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import Editor, { useMonaco } from '@monaco-editor/react';
import type * as Monaco from 'monaco-editor';
import type { HubConnection } from '@microsoft/signalr';
import * as yaml from 'js-yaml';
import { createComposeHubConnection, ComposeHubEvents, ComposeHubMethods } from '@/api/signalr';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';
import '@/styles/workspace.css';

/* ── Monaco error boundary ────────────────────────────────────────────────── */
interface EBState { error: Error | null }
class MonacoErrorBoundary extends Component<{ children: ReactNode }, EBState> {
  state: EBState = { error: null };

  static getDerivedStateFromError(error: Error): EBState {
    return { error };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) { /* logged by React */ }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      return (
        <div className="fe-loading flex-col gap-3">
          <span className="text-xs font-mono text-foreground/40 text-center px-4">
            Editor crashed — click to reload
          </span>
          <button
            type="button"
            onClick={this.reset}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-mono
              bg-sidebar-primary/10 border border-sidebar-primary/25 text-sidebar-primary
              hover:bg-sidebar-primary/20 transition-colors">
            <RefreshCw size={11} /> Reload editor
          </button>
        </div>
      );
    }
    return this.state.error === null ? this.props.children : null;
  }
}

interface Props {
  path: string;
  content: string;
  isDirty: boolean;
  isLoading: boolean;
  serverId: string;
  onChange: (v: string) => void;
  onSave: () => void;
}

/* ── Helpers ──────────────────────────────────────────────────────────────── */
function isComposeFile(path: string): boolean {
  const name = path.split('/').pop() ?? '';
  return /^docker-compose(\.\w+)?\.ya?ml$/.test(name);
}

function getLanguage(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    ts: 'typescript', tsx: 'typescript',
    js: 'javascript', jsx: 'javascript',
    json: 'json',
    yaml: 'yaml', yml: 'yaml',
    md: 'markdown',
    sh: 'shell', bash: 'shell', zsh: 'shell',
    py: 'python',
    go: 'go',
    rs: 'rust',
    toml: 'ini',
    ini: 'ini', conf: 'ini', cfg: 'ini',
    html: 'html', htm: 'html',
    css: 'css',
    xml: 'xml',
    sql: 'sql',
  };
  return map[ext] ?? 'plaintext';
}

function parseServices(content: string): string[] {
  try {
    const parsed = yaml.load(content) as Record<string, unknown>;
    if (parsed?.services && typeof parsed.services === 'object') {
      return Object.keys(parsed.services as object);
    }
  } catch { /* invalid yaml */ }
  return [];
}

/** Register both dark and light workspace themes. Safe to call many times. */
function defineWorkspaceTheme(monaco: typeof import('monaco-editor')) {
  monaco.editor.defineTheme('workspace-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: {
      'editor.background':                '#0d1117',
      'editorGutter.background':          '#0d1117',
      'editor.lineHighlightBackground':   '#161b22',
      'editorLineNumber.foreground':      '#3d444d',
      'editorLineNumber.activeForeground':'#6e7681',
      'editor.selectionBackground':       '#264f78',
      'editorIndentGuide.background1':    '#21262d',
      'editorIndentGuide.activeBackground1': '#444c56',
    },
  });
  monaco.editor.defineTheme('workspace-light', {
    base: 'vs',
    inherit: true,
    rules: [],
    colors: {
      'editor.background':                '#f8fafc',
      'editorGutter.background':          '#f8fafc',
      'editor.lineHighlightBackground':   '#f1f5f9',
      'editorLineNumber.foreground':      '#94a3b8',
      'editorLineNumber.activeForeground':'#64748b',
      'editor.selectionBackground':       '#bfdbfe',
      'editorIndentGuide.background1':    '#e2e8f0',
      'editorIndentGuide.activeBackground1': '#cbd5e1',
    },
  });
}

function useEditorTheme() {
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    const obs = new MutationObserver(() =>
      setIsDark(document.documentElement.classList.contains('dark'))
    );
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return isDark ? 'workspace-dark' : 'workspace-light';
}

/** Shared Monaco options for all file editors */
const BASE_OPTIONS: Monaco.editor.IStandaloneEditorConstructionOptions = {
  minimap:              { enabled: false },
  fontSize:             12,
  fontFamily:           'ui-monospace, monospace',
  scrollBeyondLastLine: false,
  lineNumbers:          'on',
  renderWhitespace:     'none',
  wordWrap:             'off',
  tabSize:              2,
};

/* ── Plain Monaco editor (all non-compose files) ──────────────────────────── */
function PlainMonacoEditor({ path, content, isDirty, onChange, onSave }: Omit<Props, 'isLoading' | 'serverId'>) {
  const onSaveRef = useRef(onSave);
  const editorTheme = useEditorTheme();
  useEffect(() => { onSaveRef.current = onSave; }, [onSave]);

  const confirmSave = () => {
    if (window.confirm('Save changes to this file?')) onSave();
  };

  return (
    <div className="flex flex-col h-full">
      <div className="fe-header">
        <span className="fe-path">{path}</span>
        <div className="flex items-center gap-2">
          {isDirty && <span className="fe-unsaved">● unsaved</span>}
          <button type="button" onClick={confirmSave} disabled={!isDirty}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs transition-colors
              disabled:opacity-30 disabled:cursor-not-allowed
              bg-sidebar-primary/10 border border-sidebar-primary/25 text-sidebar-primary
              hover:bg-sidebar-primary/20">
            <Save size={10} /> Save
          </button>
          <span className="fe-shortcut">Ctrl+S</span>
        </div>
      </div>
      <div className="flex-1 min-h-0">
        <MonacoErrorBoundary>
          <Editor
            height="100%"
            language={getLanguage(path)}
            theme={editorTheme}
            path={path}
            value={content}
            options={BASE_OPTIONS}
            beforeMount={defineWorkspaceTheme}
            onChange={v => onChange(v ?? '')}
            onMount={(editor, monaco) => {
              editor.addCommand(
                monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS,
                () => { if (window.confirm('Save changes to this file?')) onSaveRef.current(); },
              );
            }}
          />
        </MonacoErrorBoundary>
      </div>
    </div>
  );
}

/* ── Compose Monaco editor — glyph-margin run buttons ────────────────────── */
function ComposeMonacoEditor({ path, content, isDirty, serverId, onChange, onSave }: Omit<Props, 'isLoading'>) {
  const monacoRef    = useMonaco();
  const editorRef    = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const handleRunRef = useRef<(svc?: string) => void>(() => {});
  const onSaveRef    = useRef(onSave);
  const connRef      = useRef<HubConnection | null>(null);
  const outputEndRef = useRef<HTMLDivElement | null>(null);
  const editorTheme  = useEditorTheme();
  const token        = useAuthStore(s => s.token) ?? '';

  const [running,      setRunning]      = useState<string | null>(null);
  const [editorReady,  setEditorReady]  = useState(false);
  const [outputLines,  setOutputLines]  = useState<string[]>([]);
  const [exitCode,     setExitCode]     = useState<number | null>(null);
  const [termOpen,     setTermOpen]     = useState(false);
  const [termMinimized, setTermMinimized] = useState(false);
  const [termHeight,    setTermHeight]    = useState(220);
  const termHeightRef = useRef(220);

  const startTermDrag = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const startY  = e.clientY;
    const startH  = termHeightRef.current;
    const onMove  = (ev: MouseEvent) => {
      const next = Math.max(80, Math.min(600, startH + startY - ev.clientY));
      termHeightRef.current = next;
      setTermHeight(next);
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }, []);

  useEffect(() => { onSaveRef.current = onSave; }, [onSave]);

  const services = useMemo(() => parseServices(content), [content]);

  // Auto-scroll terminal
  useEffect(() => {
    if (!termMinimized) outputEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [outputLines, termMinimized]);

  const stopConnection = useCallback(async () => {
    if (connRef.current) {
      await connRef.current.stop().catch(() => {});
      connRef.current = null;
    }
  }, []);

  useEffect(() => () => { stopConnection(); }, [stopConnection]);

  const handleRun = useCallback(async (svc?: string) => {
    if (!token) return;

    await stopConnection();
    setRunning(svc ?? '__stack__');
    setOutputLines([]);
    setExitCode(null);
    setTermOpen(true);
    setTermMinimized(false);

    const conn = createComposeHubConnection(token);
    connRef.current = conn;

    let isDone = false;

    conn.on(ComposeHubEvents.ReceiveComposeOutput, (line: string) => {
      setOutputLines(prev => [...prev, line]);
    });

    conn.on(ComposeHubEvents.ReceiveComposeDone, (code: number) => {
      isDone = true;
      setExitCode(code);
      setRunning(null);
      if (code === 0) toast.success(`Compose${svc ? ` [${svc}]` : ''}: completed`);
      else            toast.error(`Compose exited with code ${code}`);
      conn.stop();
    });

    conn.on(ComposeHubEvents.ReceiveComposeError, (message: string) => {
      isDone = true;
      setRunning(null);
      toast.error(message);
      conn.stop();
    });

    conn.on(ComposeHubEvents.ReceiveComposeSelfDeploy, (message: string) => {
      isDone = true;
      setRunning(null);
      setOutputLines(prev => [...prev, message]);
      setExitCode(0);
      toast.info(message);
      conn.stop();
    });

    conn.onclose(() => {
      connRef.current = null;
      if (!isDone) {
        setRunning(null);
        toast.error('Compose: connection dropped unexpectedly');
      }
    });

    try {
      await conn.start();
    } catch (err: any) {
      isDone = true;
      setRunning(null);
      toast.error(err?.message ?? 'Failed to connect to compose hub');
      connRef.current = null;
      return;
    }

    const flags = svc ? [svc] : [];
    conn.invoke(ComposeHubMethods.StartCompose, serverId, path, 'up', flags)
      .catch((err: any) => {
        if (!isDone) {
          isDone = true;
          setRunning(null);
          toast.error(err?.message ?? 'Failed to start compose');
          connRef.current = null;
        }
      });
  }, [token, serverId, path, stopConnection]);

  useEffect(() => { handleRunRef.current = handleRun; }, [handleRun]);

  /* Glyph-margin decorations + click handler */
  useEffect(() => {
    if (!monacoRef || !editorRef.current || !editorReady) return;

    const editor = editorRef.current;
    const lines  = content.split('\n');

    const servicesLineIdx = lines.findIndex(l => /^services\s*:/.test(l));
    const actionMap = new Map<number, string | undefined>();

    if (servicesLineIdx >= 0) actionMap.set(servicesLineIdx + 1, undefined);
    services.forEach(svc => {
      const idx = lines.findIndex(l => new RegExp(`^  ${svc}\\s*:`).test(l));
      if (idx >= 0) actionMap.set(idx + 1, svc);
    });

    const decs: Monaco.editor.IModelDeltaDecoration[] = [];
    actionMap.forEach((svc, ln) => {
      decs.push({
        range: { startLineNumber: ln, startColumn: 1, endLineNumber: ln, endColumn: 1 },
        options: {
          glyphMarginClassName: 'compose-run-glyph',
          glyphMarginHoverMessage: { value: svc ? `▶ Run **${svc}**` : '▶ Run Stack' },
        },
      });
    });

    const collection     = editor.createDecorationsCollection(decs);
    const clickDisposable = editor.onMouseDown(e => {
      if (e.target.type === monacoRef.editor.MouseTargetType.GUTTER_GLYPH_MARGIN) {
        const ln = e.target.position?.lineNumber;
        if (ln !== undefined && actionMap.has(ln)) handleRunRef.current(actionMap.get(ln));
      }
    });

    return () => { collection.clear(); clickDisposable.dispose(); };
  }, [monacoRef, editorReady, content, services, path]);

  const confirmSave = () => {
    if (window.confirm('Save changes to this file?')) onSave();
  };

  /* ── terminal label ── */
  const termLabel = running
    ? (running === '__stack__' ? 'Running stack…' : `Running ${running}…`)
    : exitCode === null
      ? 'compose'
      : exitCode === 0 ? '✓ compose — success' : `✗ compose — exit ${exitCode}`;

  const termLabelCls = running
    ? 'compose-term-label running'
    : exitCode === null
      ? 'compose-term-label idle'
      : exitCode === 0 ? 'compose-term-label success' : 'compose-term-label failure';

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="fe-header">
        <span className="fe-path">{path}</span>
        <div className="flex items-center gap-2">
          {isDirty && <span className="fe-unsaved">● unsaved</span>}
          {running && (
            <span className="flex items-center gap-1.5 fe-shortcut">
              <Loader2 size={10} className="animate-spin" />
              {running === '__stack__' ? 'Running stack…' : `Running ${running}…`}
            </span>
          )}
          <button type="button" onClick={confirmSave} disabled={!isDirty}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs transition-colors
              disabled:opacity-30 disabled:cursor-not-allowed
              bg-sidebar-primary/10 border border-sidebar-primary/25 text-sidebar-primary
              hover:bg-sidebar-primary/20">
            <Save size={10} /> Save
          </button>
          <span className="fe-shortcut">Ctrl+S</span>
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 min-h-0">
        <MonacoErrorBoundary>
          <Editor
            height="100%"
            language="yaml"
            theme={editorTheme}
            path={path}
            value={content}
            options={{ ...BASE_OPTIONS, glyphMargin: true, codeLens: false }}
            beforeMount={defineWorkspaceTheme}
            onChange={v => onChange(v ?? '')}
            onMount={(editor, monaco) => {
              editorRef.current = editor;
              setEditorReady(true);
              editor.addCommand(
                monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS,
                () => { if (window.confirm('Save changes to this file?')) onSaveRef.current(); },
              );
            }}
          />
        </MonacoErrorBoundary>
      </div>

      {/* Mini terminal */}
      {termOpen && (
        <div className={`compose-term ${termMinimized ? 'mini' : ''}`}
          {...(!termMinimized && { style: { '--term-h': `${termHeight}px` } as React.CSSProperties })}>
          {/* Drag handle — only visible when not minimized */}
          {!termMinimized && (
            <div className="ws-resize-handle-y" onMouseDown={startTermDrag} />
          )}
          {/* Toolbar */}
          <div className="compose-term-bar">
            {running && <Loader2 size={10} className="animate-spin" style={{ color: '#38bdf8', flexShrink: 0 }} />}
            <span className={termLabelCls}>{termLabel}</span>
            <button type="button" className="compose-term-btn"
              onClick={() => setTermMinimized(m => !m)}
              title={termMinimized ? 'Expand' : 'Minimize'}>
              {termMinimized ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
            <button type="button" className="compose-term-btn"
              onClick={() => { setTermOpen(false); stopConnection(); }}
              title="Close">
              <X size={13} />
            </button>
          </div>

          {/* Output */}
          {!termMinimized && (
            <div className="compose-term-body">
              <pre className="compose-term-pre">{outputLines.join('\n')}</pre>
              {outputLines.length === 0 && running && (
                <span className="compose-term-placeholder">Connecting…</span>
              )}
              <div ref={outputEndRef} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Public component ─────────────────────────────────────────────────────── */
export default function FileEditor(props: Props) {
  if (props.isLoading) {
    return <div className="fe-loading"><Loader2 size={20} className="animate-spin" /></div>;
  }
  if (isComposeFile(props.path)) {
    return <ComposeMonacoEditor {...props} />;
  }
  return <PlainMonacoEditor {...props} />;
}
