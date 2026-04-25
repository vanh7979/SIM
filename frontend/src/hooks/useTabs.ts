import { useState, useCallback } from 'react';
import { toast } from '@/store/toastStore';

export interface Tab {
  id: string;
  label: string;
  path?: string;
  content?: string;
  isDirty?: boolean;
  isLoading?: boolean;
  isTerminal?: boolean;
}

/** Thrown when the backend says the path is a directory, not a file. */
export class IsDirectoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'IsDirectoryError';
  }
}

const TERMINAL_TAB: Tab = { id: '__terminal__', label: 'Terminal', isTerminal: true };

type WriteFn = (path: string, content: string) => Promise<unknown>;

function isDirectoryResponse(err: any): boolean {
  const msg: string = err?.message ?? '';
  return err?.statusCode === 400 && /not a file|is a directory/i.test(msg);
}

export function useTabs(
  readFile: (path: string) => Promise<string>,
  writeFile: WriteFn,
) {
  const [tabs, setTabs] = useState<Tab[]>([TERMINAL_TAB]);
  const [activeTabId, setActiveTabId] = useState('__terminal__');

  const openFile = useCallback(async (name: string, path: string) => {
    const id = `file:${path}`;
    if (tabs.find(t => t.id === id)) { setActiveTabId(id); return; }

    setTabs(prev => [...prev, { id, label: name, path, content: '', isLoading: true }]);
    setActiveTabId(id);

    try {
      const content = await readFile(path);
      setTabs(prev => prev.map(t => t.id === id ? { ...t, content, isLoading: false } : t));
    } catch (err: any) {
      // Always remove the broken tab and reset active tab
      setTabs(prev => prev.filter(t => t.id !== id));
      setActiveTabId(prev => prev === id ? '__terminal__' : prev);

      if (isDirectoryResponse(err)) {
        // Caller (ServerWorkspace) will handle expansion — rethrow without toasting
        throw new IsDirectoryError(err?.message ?? 'Target is a directory');
      }

      toast.error(err?.message ?? 'Cannot open file');
    }
  }, [tabs, readFile]);

  const closeTab = useCallback((id: string) => {
    if (id === '__terminal__') return;
    setTabs(prev => {
      const next = prev.filter(t => t.id !== id);
      if (activeTabId === id) setActiveTabId(next.at(-1)?.id ?? '__terminal__');
      return next;
    });
  }, [activeTabId]);

  const updateContent = useCallback((id: string, content: string) => {
    setTabs(prev => prev.map(t => t.id === id ? { ...t, content, isDirty: true } : t));
  }, []);

  const saveTab = useCallback(async (tab: Tab) => {
    if (!tab.path || tab.content === undefined) return;
    await writeFile(tab.path, tab.content);
    setTabs(prev => prev.map(t => t.id === tab.id ? { ...t, isDirty: false } : t));
  }, [writeFile]);

  const resetTabs = useCallback(() => {
    setTabs([TERMINAL_TAB]);
    setActiveTabId('__terminal__');
  }, []);

  const activeTab = tabs.find(t => t.id === activeTabId);

  return { tabs, activeTabId, activeTab, setActiveTabId, openFile, closeTab, updateContent, saveTab, resetTabs };
}
