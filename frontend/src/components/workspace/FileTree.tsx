import { useRef } from 'react';
import {
  ChevronRight, ChevronDown,
  Folder, FolderOpen,
  File, FileText, FileCode, FileJson, Terminal,
  Plus, FolderPlus, RefreshCw, Loader2, Download, Upload,
} from 'lucide-react';
import type { FileItem } from '@/hooks/useFileTree';
import '@/styles/workspace.css';

/* ─── File icon ──────────────────────────────────────────────────────────── */
function FileIcon({ item }: { item: FileItem }) {
  const ext = item.extension.toLowerCase();
  if (['.ts', '.tsx', '.js', '.jsx'].includes(ext))
    return <FileCode size={16} className="flex-shrink-0 text-sky-500 dark:text-sky-400" />;
  if (['.json', '.yaml', '.yml', '.toml'].includes(ext))
    return <FileJson size={16} className="flex-shrink-0 text-amber-500 dark:text-amber-400" />;
  if (['.md', '.txt', '.log'].includes(ext))
    return <FileText size={16} className="flex-shrink-0 text-slate-400 dark:text-zinc-500" />;
  if (['.sh', '.bash', '.zsh'].includes(ext))
    return <Terminal size={16} className="flex-shrink-0 text-emerald-600 dark:text-emerald-400" />;
  return <File size={16} className="flex-shrink-0 text-slate-400 dark:text-zinc-600" />;
}

function formatSize(bytes: number): string {
  if (bytes <= 0) return '';
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}k`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}M`;
}

/* ─── Breadcrumb ─────────────────────────────────────────────────────────── */
function Breadcrumb({ rootPath, activeFilePath }: { rootPath: string; activeFilePath?: string }) {
  const dir = activeFilePath
    ? activeFilePath.substring(0, activeFilePath.lastIndexOf('/')) || rootPath
    : rootPath;
  const segments = dir.split('/').filter(Boolean);

  return (
    <div className="flex items-center gap-0.5 px-3 py-2 border-b border-slate-200 dark:border-white/[0.05] overflow-x-auto min-w-0">
      {segments.map((seg, i) => (
        <span key={i} className="flex items-center gap-0.5 flex-shrink-0">
          {i > 0 && <ChevronRight size={10} className="text-slate-300 dark:text-zinc-700" />}
          <span className={`text-xs font-mono ${
            i === segments.length - 1
              ? 'text-slate-700 dark:text-zinc-300'
              : 'text-slate-400 dark:text-zinc-600'
          }`}>
            {seg}
          </span>
        </span>
      ))}
    </div>
  );
}

/* ─── Inline create input ────────────────────────────────────────────────── */
interface CreateState {
  creatingIn: string | null;
  createName: string;
  createType: 'file' | 'dir';
  onCreateNameChange: (v: string) => void;
  onCreateConfirm: () => void;
  onCreateCancel: () => void;
}

function InlineCreateInput({ createState, depthCls }: { createState: CreateState; depthCls: string }) {
  return (
    <div className={`py-1.5 pr-3 ${depthCls}`}>
      <input
        autoFocus
        value={createState.createName}
        onChange={e => createState.onCreateNameChange(e.target.value)}
        placeholder={createState.createType === 'dir' ? 'folder-name' : 'file-name.txt'}
        className="w-full rounded-md px-2.5 py-1.5 text-xs font-mono outline-none
                   bg-white dark:bg-white/[0.05]
                   border border-sidebar-primary/40 dark:border-[#00ffb2]/30
                   text-slate-800 dark:text-white/80
                   placeholder:text-slate-400 dark:placeholder:text-zinc-700
                   focus:border-sidebar-primary/70 dark:focus:border-[#00ffb2]/60"
        onKeyDown={e => {
          if (e.key === 'Enter')  createState.onCreateConfirm();
          if (e.key === 'Escape') createState.onCreateCancel();
        }}
        onBlur={createState.onCreateCancel}
      />
    </div>
  );
}

/* ─── Tree node ──────────────────────────────────────────────────────────── */
function TreeNode({
  node, depth, expandedPaths, activeFilePath, selectedPath,
  onToggle, onOpenFile, onContextMenu,
  createState, onDownload, downloadingPath,
}: {
  node: FileItem; depth: number; expandedPaths: Set<string>;
  activeFilePath?: string; selectedPath?: string;
  onToggle: (n: FileItem) => void; onOpenFile: (n: FileItem) => void;
  onContextMenu: (e: React.MouseEvent, n: FileItem) => void;
  createState: CreateState;
  onDownload?: (n: FileItem) => void;
  downloadingPath?: string | null;
}) {
  const isExpanded    = expandedPaths.has(node.path);
  const isActive      = activeFilePath === node.path;
  const isSelected    = selectedPath === node.path;
  const isCreatingIn  = createState.creatingIn === node.path;
  const depthCls      = `tree-d${Math.min(depth, 5)}`;

  const looksLikeDir = node.isDirectory;
  const showChevron  = node.isDirectory;

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        className={[
          'group flex items-center gap-2 pr-1.5 py-[5px] cursor-pointer select-none',
          'border-b border-slate-100 dark:border-white/[0.025]',
          'transition-colors duration-75',
          depthCls,
          isCreatingIn
            ? 'bg-slate-300/60 text-slate-900 dark:bg-white/[0.10] dark:text-white ring-1 ring-inset ring-slate-300 dark:ring-white/[0.08]'
            : isSelected
              ? 'bg-slate-200 text-slate-900 dark:bg-white/[0.12] dark:text-white'
              : isActive
                ? 'bg-blue-100 text-slate-900 dark:bg-white/[0.08] dark:text-white'
                : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-white/[0.04] hover:text-slate-800 dark:hover:text-zinc-200',
        ].join(' ')}
        onClick={() => node.isDirectory ? onToggle(node) : onOpenFile(node)}
        onKeyDown={e => { if (e.key === 'Enter') node.isDirectory ? onToggle(node) : onOpenFile(node); }}
        onContextMenu={e => { e.preventDefault(); onContextMenu(e, node); }}
      >
        {/* Chevron */}
        <span className="w-3 flex-shrink-0 text-slate-400 dark:text-zinc-700">
          {showChevron && (isExpanded
            ? <ChevronDown  size={11} />
            : <ChevronRight size={11} />
          )}
        </span>

        {/* Icon */}
        {looksLikeDir
          ? isExpanded
            ? <FolderOpen size={16} className="flex-shrink-0 text-amber-500 dark:text-amber-300" />
            : <Folder     size={16} className="flex-shrink-0 text-amber-500/80 dark:text-amber-400/80" />
          : <FileIcon item={node} />
        }

        {/* Name */}
        <span className="flex-1 text-sm font-mono truncate leading-none">
          {node.name}
        </span>

        {/* Size */}
        {!looksLikeDir && node.size > 0 && (
          <span className="text-xs font-mono text-slate-400 dark:text-zinc-600 flex-shrink-0 tabular-nums">
            {formatSize(node.size)}
          </span>
        )}

        {/* Download button — files only, visible on hover */}
        {!looksLikeDir && onDownload && (
          <button
            type="button"
            title={`Download ${node.name}`}
            aria-label={`Download ${node.name}`}
            disabled={downloadingPath === node.path}
            className="flex-shrink-0 w-5 h-5 rounded flex items-center justify-center
                       opacity-0 group-hover:opacity-100 transition-opacity
                       text-slate-400 dark:text-zinc-600
                       hover:text-slate-700 dark:hover:text-zinc-300
                       hover:bg-slate-200 dark:hover:bg-white/[0.08]
                       disabled:cursor-not-allowed disabled:opacity-50"
            onClick={e => { e.stopPropagation(); onDownload(node); }}
          >
            {downloadingPath === node.path
              ? <Loader2 size={11} className="animate-spin" />
              : <Download size={11} />
            }
          </button>
        )}
      </div>

      {/* Children */}
      {node.isDirectory && isExpanded && (
        <div>
          {(node.children ?? []).length === 0
            ? (
              <div className={`text-xs font-mono py-1 text-slate-400 dark:text-zinc-700 tree-d${Math.min(depth + 1, 5)}`}>
                empty
              </div>
            )
            : node.children!.map(child => (
                <TreeNode
                  key={child.path}
                  node={child}
                  depth={depth + 1}
                  expandedPaths={expandedPaths}
                  onToggle={onToggle}
                  onOpenFile={onOpenFile}
                  onContextMenu={onContextMenu}
                  activeFilePath={activeFilePath}
                  selectedPath={selectedPath}
                  createState={createState}
                  onDownload={onDownload}
                  downloadingPath={downloadingPath}
                />
              ))
          }
          {/* Inline create input for this directory */}
          {createState.creatingIn === node.path && (
            <InlineCreateInput
              createState={createState}
              depthCls={`tree-d${Math.min(depth + 1, 5)}`}
            />
          )}
        </div>
      )}
    </div>
  );
}

/* ─── FileTree root ──────────────────────────────────────────────────────── */
export interface FileTreeProps {
  tree: FileItem[]; expandedPaths: Set<string>; rootLoading: boolean;
  activeFilePath?: string; selectedPath?: string; rootPath: string;
  width?: number;
  onToggle: (n: FileItem) => void; onOpenFile: (n: FileItem) => void;
  onContextMenu: (e: React.MouseEvent, n: FileItem) => void;
  onNewFile: () => void; onNewFolder: () => void; onRefresh: () => void;
  creatingIn: string | null; createName: string; createType: 'file' | 'dir';
  onCreateNameChange: (v: string) => void;
  onCreateConfirm: () => void; onCreateCancel: () => void;
  onUpload?: (file: File) => void;
  onDownload?: (n: FileItem) => void;
  downloadingPath?: string | null;
}

export default function FileTree({
  tree, expandedPaths, rootLoading, activeFilePath, selectedPath, rootPath, width,
  onToggle, onOpenFile, onContextMenu, onNewFile, onNewFolder, onRefresh,
  creatingIn, createName, createType, onCreateNameChange, onCreateConfirm, onCreateCancel,
  onUpload, onDownload, downloadingPath,
}: FileTreeProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const createState: CreateState = {
    creatingIn, createName, createType,
    onCreateNameChange, onCreateConfirm, onCreateCancel,
  };

  return (
    <aside
      className="flex-shrink-0 flex flex-col border-r border-slate-200 dark:border-white/[0.07] overflow-hidden bg-slate-50 dark:bg-[#0c0c0c]"
      style={{ width: width ?? 256 }}
    >

      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-200 dark:border-white/[0.06] flex-shrink-0">
        <span className="text-xs font-mono uppercase tracking-[0.22em] text-slate-400 dark:text-zinc-600 select-none">
          Explorer
        </span>
        <div className="flex items-center gap-0.5">
          {([
            { icon: <Plus size={13} />,       title: 'New file',   action: onNewFile   },
            { icon: <FolderPlus size={13} />, title: 'New folder', action: onNewFolder },
            { icon: <RefreshCw size={12} />,  title: 'Refresh',    action: onRefresh   },
          ] as const).map(btn => (
            <button
              key={btn.title}
              type="button"
              title={btn.title}
              aria-label={btn.title}
              onMouseDown={e => e.preventDefault()}
              onClick={btn.action}
              className="w-6 h-6 rounded flex items-center justify-center
                         text-slate-400 dark:text-zinc-600
                         hover:text-slate-700 dark:hover:text-zinc-300
                         hover:bg-slate-200 dark:hover:bg-white/[0.05]
                         transition-colors"
            >
              {btn.icon}
            </button>
          ))}
          {onUpload && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                aria-label="Upload file"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) onUpload(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                title="Upload file"
                aria-label="Upload file"
                onMouseDown={e => e.preventDefault()}
                onClick={() => fileInputRef.current?.click()}
                className="w-6 h-6 rounded flex items-center justify-center
                           text-slate-400 dark:text-zinc-600
                           hover:text-slate-700 dark:hover:text-zinc-300
                           hover:bg-slate-200 dark:hover:bg-white/[0.05]
                           transition-colors"
              >
                <Upload size={12} />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Breadcrumb */}
      <Breadcrumb rootPath={rootPath} activeFilePath={activeFilePath} />

      {/* Column header */}
      <div className="flex items-center px-3 py-1.5 border-b border-slate-100 dark:border-white/[0.04] flex-shrink-0 bg-slate-100/50 dark:bg-white/[0.01]">
        <span className="flex-1 text-xs font-mono uppercase tracking-[0.2em] text-slate-400 dark:text-zinc-700">Name</span>
        <span className="text-xs font-mono uppercase tracking-[0.2em] text-slate-400 dark:text-zinc-700">Size</span>
      </div>

      {/* File list */}
      <div className="flex-1 overflow-y-auto tree-scrollbar">
        {rootLoading ? (
          <div className="flex items-center gap-2 px-4 py-3 text-xs font-mono text-slate-400 dark:text-zinc-600">
            <Loader2 size={12} className="animate-spin" /> Loading…
          </div>
        ) : tree.length === 0 ? (
          <div className="px-4 py-3 text-xs font-mono text-slate-400 dark:text-zinc-700">Empty directory</div>
        ) : (
          tree.map(node => (
            <TreeNode
              key={node.path}
              node={node}
              depth={0}
              expandedPaths={expandedPaths}
              onToggle={onToggle}
              onOpenFile={onOpenFile}
              onContextMenu={onContextMenu}
              activeFilePath={activeFilePath}
              selectedPath={selectedPath}
              createState={createState}
              onDownload={onDownload}
              downloadingPath={downloadingPath}
            />
          ))
        )}

        {/* Root-level create input (when creating directly in rootPath) */}
        {creatingIn === rootPath && (
          <InlineCreateInput
            createState={createState}
            depthCls="px-3"
          />
        )}
      </div>

    </aside>
  );
}
