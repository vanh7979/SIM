import { useState } from "react";
import { useSearchParams, useNavigate, useLocation } from "react-router-dom";
import {
  Lock,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Sun,
  Moon,
  Mail,
  Send,
  User,
  Monitor,
  Bell,
  ArrowLeft,
} from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { authApi } from "@/api/auth";
import { notificationsApi } from "@/api/notifications";
import { usersApi } from "@/api/users";
import { useAuthStore } from "@/store/authStore";
import { useUiStore, resolveTheme } from "@/store/uiStore";
import type { ApiError } from "@/types";
import "@/styles/servers.css";

type Section = "account" | "appearance" | "notifications";
type Status = { type: "success" | "error"; message: string } | null;

/* ── Shared components ───────────────────────────────────────────────────── */
function PwdField({
  id, label, value, onChange, show, onToggle, disabled,
}: {
  id: string; label: string; value: string;
  onChange: (v: string) => void; show: boolean;
  onToggle: () => void; disabled: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-mono uppercase tracking-widest text-foreground/35">
        {label}
      </label>
      <div className="relative group">
        <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
          <Lock size={14} className="text-foreground/20 group-focus-within:text-sidebar-primary transition-colors" />
        </div>
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          disabled={disabled}
          className="w-full pl-10 pr-10 py-2.5 rounded-lg text-sm font-mono
            bg-muted border border-input text-foreground/85
            outline-none focus:border-sidebar-primary/40 focus:bg-accent
            focus:shadow-[0_0_0_3px_rgba(0,255,178,0.07)]
            disabled:opacity-40 transition-all"
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={onToggle}
          className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-foreground/25 hover:text-foreground/55 transition-colors"
        >
          {show ? <EyeOff size={14} /> : <Eye size={14} />}
        </button>
      </div>
    </div>
  );
}

function Field({
  id, label, type = "text", value, onChange, placeholder, disabled, icon,
}: {
  id: string; label: string; type?: string; value: string;
  onChange: (v: string) => void; placeholder?: string;
  disabled?: boolean; icon?: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-mono uppercase tracking-widest text-foreground/35">
        {label}
      </label>
      <div className="relative group">
        {icon && (
          <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-foreground/20 group-focus-within:text-sidebar-primary transition-colors">
            {icon}
          </div>
        )}
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          className={`w-full ${icon ? "pl-10" : "pl-3.5"} pr-3.5 py-2.5 rounded-lg text-sm font-mono
            bg-muted border border-input text-foreground/80
            placeholder:text-foreground/20
            outline-none focus:border-sidebar-primary/40 focus:bg-accent
            focus:shadow-[0_0_0_3px_rgba(0,255,178,0.07)]
            disabled:opacity-40 transition-all`}
        />
      </div>
    </div>
  );
}

function StatusAlert({ status }: { status: Status }) {
  if (!status) return null;
  return (
    <div className={`flex items-start gap-2.5 px-4 py-3 rounded-lg text-sm font-mono
      ${status.type === "success"
        ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-500"
        : "bg-red-500/10 border border-red-500/20 text-red-500"
      }`}>
      {status.type === "success"
        ? <CheckCircle2 size={14} className="shrink-0 mt-px" />
        : <AlertCircle  size={14} className="shrink-0 mt-px" />
      }
      {status.message}
    </div>
  );
}

function SaveButton({ loading, disabled }: { loading: boolean; disabled?: boolean }) {
  return (
    <button
      type="submit"
      disabled={loading || disabled}
      className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold font-mono
        bg-sidebar-primary text-sidebar-primary-foreground
        hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed
        transition-all active:scale-[0.98]
        shadow-[0_0_16px_rgba(0,255,178,0.15)] hover:shadow-[0_0_24px_rgba(0,255,178,0.28)]"
    >
      {loading ? (
        <span className="flex items-center justify-center gap-2">
          <Loader2 size={14} className="animate-spin" /> Saving...
        </span>
      ) : "Save changes"}
    </button>
  );
}

/* ── Account: Update profile form ───────────────────────────────────────── */
function ProfileForm() {
  const { token, user, setAuth } = useAuthStore();
  const [form, setForm] = useState({ fullName: user?.fullName ?? "", email: user?.email ?? "" });
  const [status, setStatus] = useState<Status>(null);

  const { mutate: save, isPending } = useMutation({
    mutationFn: () => usersApi.updateMe({ fullName: form.fullName || undefined, email: form.email || undefined }),
    onSuccess: (data) => {
      setAuth(token!, { ...user!, fullName: form.fullName, email: form.email });
      setStatus({ type: "success", message: (data as { message?: string }).message ?? "Profile updated." });
    },
    onError: (err: unknown) => setStatus({ type: "error", message: (err as ApiError)?.message ?? "Failed to update profile." }),
  });

  const handleSubmit = (e: React.FormEvent) => { e.preventDefault(); setStatus(null); save(); };

  return (
    <div className="pb-5 border-b border-border">
      <h2 className="text-sm font-mono font-semibold text-foreground/60 mb-4">Personal Information</h2>
      <form onSubmit={handleSubmit} className="space-y-3">
        <Field id="profile-name"  label="Full Name" value={form.fullName} onChange={(v) => setForm((f) => ({ ...f, fullName: v }))} placeholder="John Doe" icon={<User size={14} />} />
        <Field id="profile-email" label="Email" type="email" value={form.email} onChange={(v) => setForm((f) => ({ ...f, email: v }))} placeholder="you@example.com" icon={<Mail size={14} />} />
        <StatusAlert status={status} />
        <SaveButton loading={isPending} />
      </form>
    </div>
  );
}

/* ── Appearance section ──────────────────────────────────────────────────── */
function AppearanceSection() {
  const theme    = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const resolved = resolveTheme(theme);

  const options: Array<{ value: "light" | "dark" | "system"; label: string; icon: React.ReactNode }> = [
    { value: "light",  label: "Light",  icon: <Sun     size={14} strokeWidth={1.75} /> },
    { value: "dark",   label: "Dark",   icon: <Moon    size={14} strokeWidth={1.75} /> },
    { value: "system", label: "System", icon: <Monitor size={14} strokeWidth={1.75} /> },
  ];

  return (
    <div className="px-7 py-6 space-y-6">
      <div>
        <h2 className="text-sm font-mono font-semibold text-foreground/60 mb-1">Theme</h2>
        <p className="text-xs font-mono text-foreground/35 mb-4">
          Choose a theme or follow your OS preference.
        </p>

        <div className="flex items-center gap-2 p-1 w-fit rounded-xl bg-muted border border-border">
          {options.map(({ value, label, icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-mono transition-all
                ${theme === value
                  ? "bg-foreground/10 text-foreground/85 shadow-sm"
                  : "text-foreground/30 hover:text-foreground/55"
                }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>

        {theme === "system" && (
          <p className="mt-3 text-xs font-mono text-foreground/25">
            Following OS — currently{" "}
            <span className="text-foreground/45">{resolved}</span>
          </p>
        )}
      </div>
    </div>
  );
}

/* ── Admin: Send test notification ────────────────────────────────────────── */
function TestNotificationSection() {
  const [testType, setTestType]     = useState<"Email" | "Telegram">("Email");
  const [testTarget, setTestTarget] = useState("");
  const [testStatus, setTestStatus] = useState<Status>(null);

  const { mutate: sendTest, isPending: isTesting } = useMutation({
    mutationFn: () => notificationsApi.sendTest(testType, testTarget),
    onSuccess: (data) => setTestStatus({ type: "success", message: (data as { message?: string }).message ?? "Test notification sent." }),
    onError:   (err: unknown) => setTestStatus({ type: "error", message: (err as ApiError)?.message ?? "Failed to send test." }),
  });

  return (
    <div className="px-7 py-6 space-y-6">
      <div>
        <h2 className="text-sm font-mono font-semibold text-foreground/60 mb-1">Send Test Notification</h2>
        <p className="text-xs font-mono text-foreground/35 mb-4">Verify your notification channels are working.</p>
        <div className="flex gap-2 mb-3">
          {(["Email", "Telegram"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => { setTestType(t); setTestStatus(null); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors
                ${testType === t
                  ? "bg-foreground/[0.08] text-foreground/80 border border-foreground/[0.12]"
                  : "text-foreground/30 border border-border hover:text-foreground/55"
                }`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <Field
            id="test-target"
            label=""
            type={testType === "Email" ? "email" : "text"}
            value={testTarget}
            onChange={(v) => { setTestTarget(v); setTestStatus(null); }}
            placeholder={testType === "Email" ? "recipient@example.com" : "Telegram Chat ID"}
            icon={testType === "Email" ? <Mail size={14} /> : <Send size={14} />}
          />
          <button
            type="button"
            disabled={isTesting || !testTarget}
            onClick={() => { setTestStatus(null); sendTest(); }}
            className="shrink-0 self-end px-4 py-2.5 rounded-lg text-sm font-mono
              text-sidebar-primary border border-sidebar-primary/25 bg-sidebar-primary/[0.07]
              hover:bg-sidebar-primary/[0.14] transition-colors disabled:opacity-40
              flex items-center gap-1.5"
          >
            {isTesting ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
            Send
          </button>
        </div>
        <div className="mt-2">
          <StatusAlert status={testStatus} />
        </div>
      </div>
    </div>
  );
}

/* ── Page ────────────────────────────────────────────────────────────────── */
export default function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const [searchParams] = useSearchParams();
  const section = (searchParams.get("section") ?? "account") as Section;
  const [oldPwd, setOldPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [cfmPwd, setCfmPwd] = useState("");
  const [showMap, setShow] = useState({ old: false, new: false, confirm: false });
  const [loading, setLoading] = useState(false);
  const [status, setStatus]   = useState<Status>(null);

  const toggle = (k: keyof typeof showMap) => setShow((m) => ({ ...m, [k]: !m[k] }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    if (newPwd.length < 6)    return setStatus({ type: "error", message: "New password must be at least 6 characters." });
    if (newPwd !== cfmPwd)    return setStatus({ type: "error", message: "Passwords do not match." });
    if (newPwd === oldPwd)    return setStatus({ type: "error", message: "New password must differ from current password." });
    setLoading(true);
    try {
      const res = await authApi.changePassword({ oldPassword: oldPwd, newPassword: newPwd });
      setStatus({ type: "success", message: res.message ?? "Password changed successfully." });
      setOldPwd(""); setNewPwd(""); setCfmPwd("");
    } catch (e) {
      setStatus({ type: "error", message: (e as ApiError).message ?? "An error occurred." });
    } finally {
      setLoading(false);
    }
  };

  const TABS: Array<{ key: Section; label: string; icon: React.ReactNode }> = [
    { key: "account",       label: "Account",       icon: <User    size={13} strokeWidth={1.75} /> },
    { key: "appearance",    label: "Appearance",    icon: <Monitor size={13} strokeWidth={1.75} /> },
    { key: "notifications", label: "Notifications", icon: <Bell    size={13} strokeWidth={1.75} /> },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-background px-8 py-12">
      <div className="servers-bg-grid" />
      <div className="relative max-w-lg">

        {from && (
          <button
            type="button"
            onClick={() => navigate(from)}
            className="flex items-center gap-1.5 mb-6 text-xs font-mono
              text-foreground/40 hover:text-foreground/75 transition-colors"
          >
            <ArrowLeft size={13} strokeWidth={2} />
            Back
          </button>
        )}

        <p className="text-xs font-mono uppercase tracking-[0.2em] text-foreground/25 mb-2">Settings</p>
        <h1 className="text-2xl font-bold text-foreground/90 mb-6">Settings</h1>

        {/* Tab bar */}
        <div className="flex items-center gap-1 mb-6 p-1 rounded-xl bg-muted border border-border w-fit">
          {TABS.map(({ key, label, icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => navigate(`/settings?section=${key}`)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-mono transition-all
                ${section === key
                  ? "bg-foreground/[8%] text-foreground/85 shadow-sm"
                  : "text-foreground/35 hover:text-foreground/60 hover:bg-foreground/[4%]"
                }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>

        {/* Cards */}
        {section === "account" && (
          <div className="space-y-4">
            {/* Card 1 — Personal Information */}
            <div className="rounded-2xl bg-card border border-border overflow-hidden">
              <div className="h-[2px] bg-gradient-to-r from-transparent via-sidebar-primary/40 to-transparent" />
              <div className="px-7 py-6 space-y-5">
                <div className="flex items-center gap-3 pb-5 border-b border-border">
                  <div className="w-10 h-10 rounded-full bg-sidebar-primary/10 border border-sidebar-primary/20 flex items-center justify-center shrink-0">
                    <span className="text-[15px] font-mono font-bold text-sidebar-primary">
                      {(user?.fullName || user?.username)?.charAt(0).toUpperCase() ?? "?"}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-mono font-semibold text-foreground/85">
                      {user?.fullName || user?.username || "—"}
                    </p>
                    {user?.email && (
                      <p className="text-xs font-mono text-foreground/40 mt-0.5">{user.email}</p>
                    )}
                    <span className="text-xs font-mono uppercase tracking-[0.18em] px-2 py-0.5 rounded-full bg-sidebar-primary/10 border border-sidebar-primary/20 text-sidebar-primary mt-1 inline-block">
                      {user?.role ?? "User"}
                    </span>
                  </div>
                </div>
                <ProfileForm />
              </div>
            </div>

            {/* Card 2 — Change Password */}
            <div className="rounded-2xl bg-card border border-border overflow-hidden">
              <div className="h-[2px] bg-gradient-to-r from-transparent via-sidebar-primary/20 to-transparent" />
              <div className="px-7 py-6">
                <h2 className="text-sm font-mono font-semibold text-foreground/60 mb-4">Change Password</h2>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <PwdField id="oldPwd" label="Current Password" value={oldPwd} onChange={setOldPwd} show={showMap.old}     onToggle={() => toggle("old")}     disabled={loading} />
                  <PwdField id="newPwd" label="New Password"     value={newPwd} onChange={setNewPwd} show={showMap.new}     onToggle={() => toggle("new")}     disabled={loading} />
                  <PwdField id="cfmPwd" label="Confirm Password" value={cfmPwd} onChange={setCfmPwd} show={showMap.confirm} onToggle={() => toggle("confirm")} disabled={loading} />
                  <StatusAlert status={status} />
                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={loading || !oldPwd || !newPwd || !cfmPwd}
                      className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold font-mono
                        bg-sidebar-primary text-sidebar-primary-foreground
                        hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed
                        transition-all active:scale-[0.98]
                        shadow-[0_0_16px_rgba(0,255,178,0.15)] hover:shadow-[0_0_24px_rgba(0,255,178,0.28)]"
                    >
                      {loading ? (
                        <span className="flex items-center justify-center gap-2">
                          <Loader2 size={14} className="animate-spin" /> Saving...
                        </span>
                      ) : "Save changes"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {(section === "appearance" || section === "notifications") && (
          <div className="rounded-2xl bg-card border border-border overflow-hidden">
            <div className="h-[2px] bg-gradient-to-r from-transparent via-sidebar-primary/40 to-transparent" />
            {section === "appearance" && <AppearanceSection />}
            {section === "notifications" && (
              user?.role === "Admin"
                ? <TestNotificationSection />
                : (
                  <div className="px-7 py-6">
                    <p className="text-sm font-mono text-foreground/40">
                      Notification settings are managed by the administrator.
                    </p>
                  </div>
                )
            )}
          </div>
        )}

      </div>
    </div>
  );
}
