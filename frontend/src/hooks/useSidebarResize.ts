import { useCallback, useEffect, useState } from 'react';

const MIN_W = 200;
const MAX_W = 450;
const DEFAULT_W = 256; // 64 * 4 = w-64

export function useSidebarResize() {
  const [width, setWidth] = useState(DEFAULT_W);

  const onResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = width;

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev: MouseEvent) => {
      const next = Math.min(MAX_W, Math.max(MIN_W, startW + ev.clientX - startX));
      setWidth(next);
    };

    const onUp = () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, [width]);

  // Keep CSS variable in sync so Header and other fixed elements can read it
  useEffect(() => {
    document.documentElement.style.setProperty('--sidebar-w', `${width}px`);
  }, [width]);

  return { width, onResizeStart };
}
