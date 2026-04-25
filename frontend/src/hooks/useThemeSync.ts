import { useEffect } from 'react';
import { useUiStore } from '@/store/uiStore';

/**
 * Mount once at the app root (AppShell).
 * When the user has chosen "system", this hook listens for OS-level
 * prefers-color-scheme changes and updates the <html> class in real time.
 */
export function useThemeSync() {
  const theme = useUiStore((s) => s.theme);

  useEffect(() => {
    if (theme !== 'system') return;

    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    const handler = (e: MediaQueryListEvent) => {
      document.documentElement.classList.toggle('dark', e.matches);
    };

    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme]);
}
