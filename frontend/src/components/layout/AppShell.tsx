import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header  from './Header';
import { useThemeSync } from '@/hooks/useThemeSync';
import { useSidebarResize } from '@/hooks/useSidebarResize';

export default function AppShell() {
  useThemeSync();
  const { width, onResizeStart, mobileOpen, toggleMobile } = useSidebarResize();

  return (
    <div className="bg-background min-h-screen">
      <Sidebar width={width} onResizeStart={onResizeStart} mobileOpen={mobileOpen} onMobileClose={toggleMobile} />
      {/* Overlay for mobile when sidebar open */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-10 bg-black/50 md:hidden"
          onClick={toggleMobile}
        />
      )}
      <Header sidebarWidth={width} onMenuClick={toggleMobile} />
      <main
        className="pt-14 flex flex-col min-h-[calc(100vh-56px)]"
        style={{ marginLeft: width }}
      >
        <Outlet />
      </main>
    </div>
  );
}
