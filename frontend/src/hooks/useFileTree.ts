import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { filesApi as fileApi } from '@/api/files';
import type { FileItem } from '@/types';

export type { FileItem };

function patchTree(nodes: FileItem[], targetPath: string, children: FileItem[]): FileItem[] {
  return nodes.map(n =>
    n.path === targetPath ? { ...n, children }
    : n.children ? { ...n, children: patchTree(n.children, targetPath, children) }
    : n,
  );
}

function removeFromTree(nodes: FileItem[], path: string): FileItem[] {
  return nodes
    .filter(n => n.path !== path)
    .map(n => n.children ? { ...n, children: removeFromTree(n.children, path) } : n);
}

export function useFileTree(serverId: string, rootPath = '/opt') {
  const qc = useQueryClient();
  const [tree, setTree]                   = useState<FileItem[]>([]);
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set([rootPath]));

  const { data: rootData, isLoading: rootLoading } = useQuery({
    queryKey: ['files', serverId, rootPath],
    queryFn:  () => fileApi.list(serverId, rootPath),
    enabled:  !!serverId,
  });

  useEffect(() => { if (rootData) setTree(rootData); }, [rootData]);

  const loadChildren = useCallback(async (node: FileItem) => {
    const children = await fileApi.list(serverId, node.path);
    setTree(prev => patchTree(prev, node.path, children));
    setExpandedPaths(prev => new Set([...prev, node.path]));
  }, [serverId]);

  const toggleExpand = useCallback((node: FileItem) => {
    if (!node.isDirectory) return;
    if (expandedPaths.has(node.path)) {
      setExpandedPaths(prev => { const s = new Set(prev); s.delete(node.path); return s; });
    } else {
      loadChildren(node);
    }
  }, [expandedPaths, loadChildren]);

  /** Re-fetch the parent directory and patch tree accordingly */
  const refreshParent = useCallback(async (path: string) => {
    const parent = path.split('/').slice(0, -1).join('/') || '/';
    const children = await fileApi.list(serverId, parent);
    if (parent === rootPath) {
      // rootPath items are the direct tree array, not a node inside it
      setTree(children);
    } else {
      setTree(prev => patchTree(prev, parent, children));
    }
  }, [serverId, rootPath]);

  const deleteMutation = useMutation({
    mutationFn: ({ path }: { path: string }) => fileApi.delete(serverId, path),
    onSuccess:  (_, { path }) => setTree(prev => removeFromTree(prev, path)),
  });

  const renameMutation = useMutation({
    mutationFn: ({ path, newName }: { path: string; newName: string }) =>
      fileApi.rename(serverId, path, newName),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['files', serverId] }),
  });

  const mkdirMutation = useMutation({
    mutationFn: ({ path }: { path: string }) => fileApi.mkdir(serverId, path),
    onSuccess:  (_, { path }) => refreshParent(path),
  });

  const createFileMutation = useMutation({
    mutationFn: ({ path }: { path: string }) => fileApi.write(serverId, path, ''),
    onSuccess:  (_, { path }) => refreshParent(path),
  });

  /**
   * Fallback for symlink-to-directory entries where isDirectory is reported as false.
   * Patches the node to isDirectory:true, loads its children, and expands it.
   */
  /** Expand a directory by path without toggling — safe to call even if already expanded */
  const ensureExpanded = useCallback(async (path: string) => {
    if (expandedPaths.has(path)) return;
    function find(nodes: FileItem[]): FileItem | null {
      for (const n of nodes) {
        if (n.path === path) return n;
        if (n.children) { const f = find(n.children); if (f) return f; }
      }
      return null;
    }
    const node = find(tree);
    if (node) await loadChildren(node);
  }, [expandedPaths, tree, loadChildren]);

  const expandAsDir = useCallback(async (node: FileItem) => {
    // Patch the node itself to isDirectory:true so icons/chevrons update
    setTree(prev => {
      function patch(nodes: FileItem[]): FileItem[] {
        return nodes.map(n =>
          n.path === node.path ? { ...n, isDirectory: true }
          : n.children ? { ...n, children: patch(n.children) }
          : n,
        );
      }
      return patch(prev);
    });
    await loadChildren({ ...node, isDirectory: true });
  }, [loadChildren]);

  const refreshRoot = useCallback(() => {
    setExpandedPaths(new Set([rootPath]));
    qc.invalidateQueries({ queryKey: ['files', serverId, rootPath] });
  }, [qc, serverId, rootPath]);

  return {
    tree, expandedPaths, toggleExpand, rootLoading,
    deleteItem:  deleteMutation.mutate,
    renameItem:  renameMutation.mutate,
    mkdir:       mkdirMutation.mutate,
    createFile:  createFileMutation.mutate,
    ensureExpanded,
    expandAsDir,
    refreshRoot,
    refreshDir:  refreshParent,
    readFile:    (path: string) => fileApi.read(serverId, path),
    writeFile:   (path: string, content: string) => fileApi.write(serverId, path, content),
  };
}
