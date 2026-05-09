import { useState, useRef, useEffect } from "react";
import { useNavigate, useMatch, useLocation, Link } from "react-router-dom";
import { LogOut, ChevronDown, Settings, ChevronRight, ArrowLeft, Loader2, Menu } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { useServerDetail } from "@/hooks/useServers";
import { useBackgroundJobsStore } from "@/store/backgroundJobsStore";

interface HeaderProps {
  sidebarWidth: number;
  onMenuClick: () => void;
}

export default function Header({ sidebarWidth, onMenuClick }: HeaderProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const user   = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [open, setOpen] = useState(false);
  const dropRef = useRef<HTMLDivElement>(null);

  const serverMatch    = useMatch('/servers/:serverId');
  const settingsMatch  = useMatch('/settings');
  const serverId       = serverMatch?.params?.serverId ?? '';
  const { data: server } = useServerDetail(serverId);
  const serverName     = server?.name ?? serverId;
  const from           = settingsMatch ? (location.state as { from?: string } | null)?.from : null;
  const activeJobs  = useBackgroundJobsStore(s => s.jobs);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (dropRef.current && !dropRef.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const handleLogout = () => {
    setOpen(false);
    logout();
    navigate("/login", { replace: true });
  };

  const handleSettings = () => {
    setOpen(false);
    navigate("/settings", { state: { from: location.pathname + location.search } });
  };

  const displayName = user?.fullName || user?.username || "—";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <header
      className="fixed top-0 right-0 h-14 z-10 flex items-center justify-between px-6
        bg-sidebar/80 backdrop-blur-md border-b border-border"
      style={{ left: sidebarWidth }}
    >
      {/* Hamburger — mobile only */}
      <button
        type="button"
        onClick={onMenuClick}
        className="md:hidden mr-2 p-1.5 rounded-lg text-foreground/45 hover:text-foreground/80
          hover:bg-muted transition-colors flex-shrink-0"
      >
        <Menu size={17} strokeWidth={2} />
      </button>

      {/* Left: breadcrumb / back button */}
      {from ? (
        <button
          type="button"
          onClick={() => navigate(from)}
          className="flex items-center gap-1.5 text-xs font-mono
            text-foreground/45 hover:text-foreground/80 transition-colors"
        >
          <ArrowLeft size={13} strokeWidth={2} />
          Back
        </button>
      ) : serverMatch ? (
        <div className="flex items-center gap-1.5 min-w-0">
          <Link
            to="/servers"
            className="text-xs font-mono text-foreground/40 hover:text-foreground/70 transition-colors flex-shrink-0"
          >
            Servers
          </Link>
          <ChevronRight size={12} strokeWidth={2} className="text-foreground/20 flex-shrink-0" />
          <span className="text-xs font-mono text-foreground/75 font-medium truncate">
            {serverName}
          </span>
        </div>
      ) : (
        <div />
      )}

      {/* Background jobs indicator */}
      {activeJobs.length > 0 && (
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-border bg-muted/50 mr-3">
          <Loader2 size={11} style={{ animation: 'spin 1s linear infinite', color: '#38bdf8', flexShrink: 0 }} />
          <span className="text-xs font-mono text-foreground/55">
            {activeJobs.length === 1
              ? activeJobs[0].label
              : `${activeJobs.length} jobs`}
          </span>
        </div>
      )}

      {/* Avatar + dropdown */}
      <div className="relative" ref={dropRef}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-colors
            hover:bg-muted border border-transparent hover:border-border"
        >
          <div className="w-6 h-6 rounded-full bg-sidebar-primary/15 border border-sidebar-primary/25
            flex items-center justify-center flex-shrink-0">
            <span className="text-xs font-mono font-bold text-sidebar-primary">
              {initial}
            </span>
          </div>
          <span className="text-sm font-mono text-foreground/55 max-w-[120px] truncate">
            {displayName}
          </span>
          <ChevronDown
            size={12}
            strokeWidth={2}
            className={`text-foreground/25 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          />
        </button>

        {open && (
          <div className="absolute right-0 top-full mt-2 w-52 rounded-xl z-50
            bg-popover border border-border shadow-2xl overflow-hidden">

            {/* User info */}
            <div className="px-4 py-3 border-b border-border">
              <p className="text-sm font-mono font-semibold text-foreground/85 truncate">
                {displayName}
              </p>
              <span className="inline-block mt-1.5 text-xs font-mono uppercase tracking-[0.18em]
                px-2 py-0.5 rounded-full bg-sidebar-primary/10 border border-sidebar-primary/20 text-sidebar-primary">
                {user?.role ?? "User"}
              </span>
            </div>

            {/* Actions */}
            <div className="p-1.5 space-y-0.5">
              <button
                type="button"
                onClick={handleSettings}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-mono
                  text-foreground/40 hover:text-foreground/75 hover:bg-muted transition-colors"
              >
                <Settings size={13} strokeWidth={2} />
                Settings
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-mono
                  text-foreground/40 hover:text-destructive hover:bg-destructive/[7%] transition-colors"
              >
                <LogOut size={13} strokeWidth={2} />
                Sign out
              </button>
            </div>

          </div>
        )}
      </div>
    </header>
  );
}
