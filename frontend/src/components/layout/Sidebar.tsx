import { NavLink } from "react-router-dom";
import { Terminal, Server, Users, ClipboardList, BarChart3 } from "lucide-react";
import { useAuthStore } from "@/store/authStore";

type NavItem = { to: string; icon: React.ReactNode; label: string };

const MAIN_NAV: NavItem[] = [
  { to: "/servers",     icon: <Server       size={15} strokeWidth={1.75} />, label: "Servers"   },
];
const ADMIN_NAV: NavItem[] = [
  { to: "/admin/users",   icon: <Users        size={15} strokeWidth={1.75} />, label: "Users"     },
  { to: "/admin/audit",   icon: <ClipboardList size={15} strokeWidth={1.75} />, label: "Audit Log" },
  { to: "/admin/reports", icon: <BarChart3     size={15} strokeWidth={1.75} />, label: "Reports"   },
];

function SidebarLink({ to, icon, label }: NavItem) {
  return (
    <NavLink to={to}>
      {({ isActive }) => (
        <div
          className={`relative flex items-center gap-2.5 pl-4 pr-3 py-[9px] rounded-lg
            text-sm font-mono cursor-pointer transition-colors select-none
            ${isActive
              ? "bg-foreground/[7%] text-foreground/90"
              : "text-foreground/35 hover:text-foreground/65 hover:bg-muted"
            }`}
        >
          {isActive && (
            <span className="absolute left-0 top-[18%] bottom-[18%] w-[2px] bg-sidebar-primary rounded-r" />
          )}
          {icon}
          {label}
        </div>
      )}
    </NavLink>
  );
}

interface SidebarProps {
  width: number;
  onResizeStart: (e: React.MouseEvent) => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export default function Sidebar({ width, onResizeStart, mobileOpen, onMobileClose }: SidebarProps) {
  const role = useAuthStore((s) => s.user?.role ?? null);

  return (
    <aside
      className={`fixed left-0 top-0 h-screen flex flex-col z-20 bg-sidebar border-r border-border transition-transform duration-200
        ${width === 0 ? (mobileOpen ? 'translate-x-0' : '-translate-x-full') : ''}`}
      style={{ width: width === 0 ? 256 : width }}
    >

      {/* Brand */}
      <div className="flex items-center gap-2.5 px-5 h-14 border-b border-border flex-shrink-0">
        <div className="w-7 h-7 rounded-lg bg-muted border border-border flex items-center justify-center">
          <Terminal size={14} className="text-sidebar-primary" strokeWidth={1.75} />
        </div>
        <span className="font-mono font-semibold text-[15px] text-sidebar-primary">
          SIM
        </span>
        <span className="font-mono text-xs text-foreground/20 ml-auto">v2.0</span>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {MAIN_NAV.map((item) => (
          <SidebarLink key={item.to} {...item} />
        ))}

        {role === "Admin" && (
          <>
            <p className="px-3 pt-5 pb-1.5 text-xs uppercase tracking-[0.22em] font-mono text-foreground/25 select-none">
              Admin
            </p>
            {ADMIN_NAV.map((item) => (
              <SidebarLink key={item.to} {...item} />
            ))}
          </>
        )}
      </nav>

      {/* WS status */}
      <div className="px-4 py-3.5 border-t border-border flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sidebar-primary opacity-50" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-sidebar-primary" />
          </span>
          <span className="text-sm font-mono text-foreground/30">
            WebSocket: Connected
          </span>
        </div>
      </div>

      {/* Resize handle */}
      <div
        onMouseDown={onResizeStart}
        className="absolute right-0 top-0 h-full w-1 cursor-col-resize group z-10"
      >
        <div className="h-full w-px bg-border group-hover:bg-sidebar-primary/40 transition-colors duration-150" />
      </div>

    </aside>
  );
}
