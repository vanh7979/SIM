import { useState, useEffect, useCallback, useRef } from "react";
import { IsDirectoryError } from "@/hooks/useTabs";
import {
  Terminal,
  ChevronRight,
  X,
  FileText,
  Pencil,
  Trash2,
  Plus,
  FolderPlus,
  Copy,
} from "lucide-react";
import { filesApi } from "@/api/files";
import { toast } from "@/store/toastStore";
import FileTree from "./FileTree";
import FileEditor from "./FileEditor";
import TerminalPane, { WsStatusBadge } from "./TerminalPane";
import { useFileTree, type FileItem } from "@/hooks/useFileTree";
import { useTerminal } from "@/hooks/useTerminal";
import { useTabs } from "@/hooks/useTabs";
import ConfirmModal from "@/components/ui/ConfirmModal";
import "@/styles/workspace.css";

const ALLOWED_PATHS = ["/opt", "/etc", "/var/log", "/home", "/root"];

interface Props {
  serverId: string;
  serverName?: string;
  rootPath?: string;
}
interface CtxMenu {
  x: number;
  y: number;
  node: FileItem;
}

export default function ServerWorkspace({
  serverId,
  serverName = "Server",
  rootPath: initialRoot = "/opt",
}: Props) {
  const [rootPath, setRootPath] = useState(initialRoot);

  const ft = useFileTree(serverId, rootPath);
  const trm = useTerminal(serverId);
  const tb = useTabs(
    ft.readFile,
    ft.writeFile as (p: string, c: string) => Promise<unknown>,
  );

  const [explorerWidth, setExplorerWidth] = useState(256);
  const explorerWidthRef = useRef(256);

  const startExplorerDrag = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = explorerWidthRef.current;
    const onMove = (ev: MouseEvent) => {
      const next = Math.max(150, Math.min(480, startW + ev.clientX - startX));
      explorerWidthRef.current = next;
      setExplorerWidth(next);
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }, []);

  const [selectedNode, setSelectedNode] = useState<FileItem | null>(null);
  const [downloadingPath, setDownloadingPath] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FileItem | null>(null);

  const [ctxMenu, setCtxMenu] = useState<CtxMenu | null>(null);
  const [creatingIn, setCreatingIn] = useState<string | null>(null);
  const [createType, setCreateType] = useState<"file" | "dir">("file");
  const [createName, setCreateName] = useState("");

  useEffect(() => {
    const h = () => setCtxMenu(null);
    document.addEventListener("click", h);
    return () => document.removeEventListener("click", h);
  }, []);

  const handleConfirmCreate = useCallback(() => {
    if (!createName.trim() || !creatingIn) return;
    const path = `${creatingIn}/${createName.trim()}`;
    if (createType === 'file') {
      ft.createFile({ path });
    } else {
      ft.mkdir({ path });
    }
    setCreatingIn(null);
    setCreateName("");
  }, [createName, creatingIn, createType, ft]);

  /** Returns the best directory to create a new file/folder in */
  const getDefaultCreateDir = useCallback((): string => {
    if (selectedNode) {
      return selectedNode.isDirectory
        ? selectedNode.path
        : selectedNode.path.substring(0, selectedNode.path.lastIndexOf('/')) || rootPath;
    }
    const activePath = tb.activeTab?.path;
    if (activePath) {
      const idx = activePath.lastIndexOf('/');
      return idx > 0 ? activePath.substring(0, idx) : rootPath;
    }
    return rootPath;
  }, [selectedNode, tb.activeTab, rootPath]);

  const handleDownload = useCallback(async (node: FileItem) => {
    setDownloadingPath(node.path);
    try {
      const { blob, filename } = await filesApi.download(serverId, node.path);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error(`Failed to download ${node.name}`);
    } finally {
      setDownloadingPath(null);
    }
  }, [serverId]);

  const handleUpload = useCallback(async (file: File) => {
    const dir = getDefaultCreateDir();
    const path = `${dir}/${file.name}`;
    try {
      const result = await filesApi.upload(serverId, path, file);
      await ft.refreshDir(path);
      const kb = (result.size / 1024).toFixed(1);
      toast.success(`Uploaded ${file.name} (${kb} KB)`);
    } catch {
      toast.error(`Failed to upload ${file.name}`);
    }
  }, [serverId, getDefaultCreateDir, ft]);

  const handleToggle = useCallback((node: FileItem) => {
    setSelectedNode(node);
    ft.toggleExpand(node);
  }, [ft]);

  const handleOpenFile = useCallback(
    async (node: FileItem) => {
      setSelectedNode(node);
      if (node.isDirectory) { ft.toggleExpand(node); return; }
      try {
        await tb.openFile(node.name, node.path);
      } catch (err) {
        if (err instanceof IsDirectoryError) {
          ft.expandAsDir(node);
        }
      }
    },
    [tb, ft],
  );

  const ctxActions = ctxMenu
    ? [
        {
          label: "Rename",
          icon: <Pencil size={11} />,
          action: () => setCtxMenu(null),
        },
        {
          label: "Delete",
          icon: <Trash2 size={11} />,
          action: () => {
            setDeleteTarget(ctxMenu.node);
            setCtxMenu(null);
          },
          danger: true,
        },
        ...(ctxMenu.node.isDirectory
          ? [
              {
                label: "New file here",
                icon: <Plus size={11} />,
                action: () => {
                  // Auto-expand the folder so the inline input is visible
                  if (!ft.expandedPaths.has(ctxMenu.node.path)) {
                    ft.toggleExpand(ctxMenu.node);
                  }
                  setCreatingIn(ctxMenu.node.path);
                  setCreateType("file");
                  setCreateName("");
                  setCtxMenu(null);
                },
              },
              {
                label: "New folder here",
                icon: <FolderPlus size={11} />,
                action: () => {
                  if (!ft.expandedPaths.has(ctxMenu.node.path)) {
                    ft.toggleExpand(ctxMenu.node);
                  }
                  setCreatingIn(ctxMenu.node.path);
                  setCreateType("dir");
                  setCreateName("");
                  setCtxMenu(null);
                },
              },
            ]
          : [
              {
                label: "Copy path",
                icon: <Copy size={11} />,
                action: () => {
                  navigator.clipboard.writeText(ctxMenu.node.path);
                  setCtxMenu(null);
                },
              },
              {
                label: "Open in terminal",
                icon: <Terminal size={11} />,
                action: () => {
                  tb.setActiveTabId("__terminal__");
                  if (trm.status === "ready")
                    trm.sendInput(`cat ${ctxMenu.node.path}`);
                  setCtxMenu(null);
                },
              },
            ]),
      ]
    : [];

  return (
    <div
      className="flex flex-col h-full rounded-xl overflow-hidden font-mono"
      style={{
        background: "var(--ws-bg)",
        border: "1px solid var(--ws-border)",
      }}
    >
      {/* Title bar */}
      <div
        className="flex items-center gap-3 px-4 py-2.5 border-b flex-shrink-0"
        style={{
          background: "var(--ws-bg-surface)",
          borderColor: "var(--ws-border)",
        }}
      >
        <div className="flex items-center gap-2">
          <div
            className="w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0
              bg-sidebar-primary/10 border border-sidebar-primary/20"
          >
            <Terminal size={13} style={{ color: "var(--ws-accent)" }} />
          </div>
          <span
            className="text-sm font-semibold"
            style={{ color: "var(--ws-text)" }}
          >
            {serverName}
          </span>
          <ChevronRight size={12} style={{ color: "var(--ws-text-dim)" }} />
          {/* Root path selector */}
          <select
            value={rootPath}
            onChange={(e) => setRootPath(e.target.value)}
            className="ws-path-select"
          >
            {ALLOWED_PATHS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div className="ml-auto">
          <WsStatusBadge status={trm.status} />
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <FileTree
          tree={ft.tree}
          expandedPaths={ft.expandedPaths}
          rootLoading={ft.rootLoading}
          activeFilePath={tb.activeTab?.path}
          rootPath={rootPath}
          width={explorerWidth}
          onToggle={handleToggle}
          onOpenFile={handleOpenFile}
          selectedPath={selectedNode?.path}
          onContextMenu={(e, n) => {
            setSelectedNode(n);
            setCtxMenu({ x: e.clientX, y: e.clientY, node: n });
          }}
          onNewFile={async () => {
            const dir = getDefaultCreateDir();
            await ft.ensureExpanded(dir);
            setCreatingIn(dir);
            setCreateType("file");
            setCreateName("");
          }}
          onNewFolder={async () => {
            const dir = getDefaultCreateDir();
            await ft.ensureExpanded(dir);
            setCreatingIn(dir);
            setCreateType("dir");
            setCreateName("");
          }}
          onRefresh={() => {
            ft.refreshRoot();
            tb.resetTabs();
            setSelectedNode(null);
            setCreatingIn(null);
            setCreateName('');
            setCtxMenu(null);
          }}
          onUpload={handleUpload}
          onDownload={handleDownload}
          downloadingPath={downloadingPath}
          creatingIn={creatingIn}
          createName={createName}
          createType={createType}
          onCreateNameChange={setCreateName}
          onCreateConfirm={handleConfirmCreate}
          onCreateCancel={() => {
            setCreatingIn(null);
            setCreateName("");
          }}
        />

        {/* Vertical resize handle */}
        <div className="ws-resize-handle-x" onMouseDown={startExplorerDrag} />

        <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
          {/* Tab bar */}
          <div
            className="flex items-end overflow-x-auto border-b flex-shrink-0"
            style={{
              background: "var(--ws-bg-surface)",
              borderColor: "var(--ws-border)",
            }}
          >
            {tb.tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => tb.setActiveTabId(tab.id)}
                className={`ws-tab ${tab.id === tb.activeTabId ? "active" : ""}`}
              >
                {tab.isTerminal ? (
                  <Terminal
                    size={11}
                    style={{
                      color:
                        tab.id === tb.activeTabId
                          ? "var(--ws-accent)"
                          : "var(--ws-text-dim)",
                    }}
                  />
                ) : (
                  <FileText
                    size={11}
                    style={{
                      color:
                        tab.id === tb.activeTabId
                          ? "#38bdf8"
                          : "var(--ws-text-dim)",
                    }}
                  />
                )}
                {tab.label}
                {tab.isDirty && (
                  <span
                    className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                    style={{ background: "#fbbf24" }}
                  />
                )}
                {!tab.isTerminal && (
                  <span
                    className="ws-tab-close w-4 h-4 rounded flex items-center justify-center"
                    onClick={(e) => {
                      e.stopPropagation();
                      tb.closeTab(tab.id);
                    }}
                  >
                    <X size={9} />
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Pane content — min-h-0 để flex-1 hoạt động đúng */}
          <div className="flex flex-col flex-1 min-h-0">
            {tb.activeTab?.isTerminal ? (
              <TerminalPane
                status={trm.status}
                lines={trm.lines}
                onConnect={trm.connect}
                onSend={trm.sendInput}
                onClear={trm.clearLines}
                onDisconnect={trm.disconnect}
              />
            ) : tb.activeTab ? (
              <FileEditor
                path={tb.activeTab.path ?? ""}
                content={tb.activeTab.content ?? ""}
                isDirty={!!tb.activeTab.isDirty}
                isLoading={!!tb.activeTab.isLoading}
                serverId={serverId}
                onChange={(v) => tb.updateContent(tb.activeTab!.id, v)}
                onSave={() => tb.saveTab(tb.activeTab!)}
              />
            ) : (
              <div className="ws-empty-pane">Select a file to open</div>
            )}
          </div>
        </div>
      </div>

      {/* Delete confirmation modal */}
      {deleteTarget && (
        <ConfirmModal
          title={`Delete ${deleteTarget.isDirectory ? 'Folder' : 'File'}`}
          message={
            <span>
              Are you sure you want to delete{' '}
              <span className="text-foreground/80 font-semibold">{deleteTarget.name}</span>?
              {deleteTarget.isDirectory && ' This will remove all contents inside.'}
            </span>
          }
          confirmLabel="Delete"
          danger
          onConfirm={() => {
            ft.deleteItem({ path: deleteTarget.path });
            setDeleteTarget(null);
          }}
          onClose={() => setDeleteTarget(null)}
        />
      )}

      {/* Context menu */}
      {ctxMenu && (
        <div
          className="ws-ctx-menu"
          style={{ top: ctxMenu.y, left: ctxMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          {ctxActions.map((item) => (
            <button
              type="button"
              key={item.label}
              onClick={item.action}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs transition-colors cursor-pointer
                hover:bg-muted
                ${item.danger
                  ? 'text-red-500 dark:text-red-400'
                  : 'text-foreground/65 hover:text-foreground/90'
                }`}
            >
              {item.icon} {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
