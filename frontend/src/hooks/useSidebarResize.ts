import { useCallback, useEffect, useState } from 'react';

const MIN_W = 200;
const MAX_W = 450;
const DEFAULT_W = 256;
const MOBILE_BREAKPOINT = 768;

export function useSidebarResize() {
  const isMobile = () => window.innerWidth < MOBILE_BREAKPOINT;
  const [width, setWidth]           = useState(() => isMobile() ? 0 : DEFAULT_W);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Collapse/expand on resize
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= MOBILE_BREAKPOINT) {
        setMobileOpen(false);
        setWidth((w) => w === 0 ? DEFAULT_W : w);
      } else {
        setWidth(0);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const toggleMobile = useCallback(() => {
    setMobileOpen((v) => !v);
  }, []);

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

  useEffect(() => {
    document.documentElement.style.setProperty('--sidebar-w', `${width}px`);
  }, [width]);

  return { width, onResizeStart, mobileOpen, toggleMobile };
}
