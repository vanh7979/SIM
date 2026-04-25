import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header  from './Header';
import { useThemeSync } from '@/hooks/useThemeSync';
import { useSidebarResize } from '@/hooks/useSidebarResize';

export default function AppShell() {
  useThemeSync();
  const { width, onResizeStart } = useSidebarResize();

  return (
    <div className="bg-background min-h-screen">
      <Sidebar width={width} onResizeStart={onResizeStart} />
      <Header sidebarWidth={width} />
      <main
        className="pt-14 flex flex-col min-h-[calc(100vh-56px)]"
        style={{ marginLeft: width }}
      >
        <Outlet />
      </main>
    </div>
  );
}
