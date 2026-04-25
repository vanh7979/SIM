import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Users,
  Search,
  RefreshCw,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  X,
  UserPlus,
  Lock,
  ChevronLeft,
  ChevronRight,
  Pencil,
  ShieldCheck,
  Server,
  KeyRound,
} from "lucide-react";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { usersApi } from "@/api/users";
import { authApi } from "@/api/auth";
import type { UserDto, UsersFilter, CreateUserRequest, UpdateUserRequest } from "@/api/users";
import { serversApi } from "@/api/servers";
import type { ApiError } from "@/types";
import "@/styles/servers.css";

/* ── Toast ───────────────────────────────────────────────────────────────── */
interface ToastState {
  type: "success" | "error";
  message: string;
}

function Toast({
  toast,
  onClose,
}: {
  toast: ToastState;
  onClose: () => void;
}) {
  useEffect(() => {
    const t = setTimeout(onClose, 4000);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div
      className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-xl
        shadow-2xl border font-mono text-sm max-w-sm
        ${toast.type === "success" ? "bg-emerald-500/10 border-[#34d399]/25 text-[#34d399]" : "bg-red-500/10 border-[#f87171]/25 text-[#f87171]"}`}
    >
      {toast.type === "success" ? (
        <CheckCircle2 size={14} className="shrink-0" />
      ) : (
        <AlertCircle size={14} className="shrink-0" />
      )}
      <span className="flex-1">{toast.message}</span>
      <button
        type="button"
        onClick={onClose}
        title="Dismiss"
        className="opacity-40 hover:opacity-80 transition-opacity ml-1"
      >
        <X size={12} />
      </button>
    </div>
  );
}

/* ── Delete confirmation modal ───────────────────────────────────────────── */
function DeleteModal({
  user,
  onConfirm,
  onClose,
  isLoading,
  error,
}: {
  user: UserDto;
  onConfirm: () => void;
  onClose: () => void;
  isLoading: boolean;
  error: string | null;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl w-full max-w-sm mx-4 overflow-hidden shadow-2xl">
        <div className="h-[2px] bg-gradient-to-r from-transparent via-[#f87171]/40 to-transparent" />
        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-full bg-[#f87171]/10 border border-[#f87171]/20 flex items-center justify-center shrink-0">
              <Trash2 size={14} className="text-[#f87171]" />
            </div>
            <div>
              <h2 className="text-sm font-mono font-semibold text-foreground/85">
                Delete User
              </h2>
              <p className="text-xs font-mono text-foreground/35 mt-0.5">
                This action cannot be undone.
              </p>
            </div>
          </div>

          <p className="text-sm font-mono text-foreground/50 mb-4">
            Are you sure you want to delete{" "}
            <span className="text-foreground/80 font-semibold">
              {user.fullName || user.username}
            </span>
            ?
          </p>

          {error && (
            <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-lg bg-[#f87171]/10 border border-[#f87171]/20 text-[#f87171] text-xs font-mono mb-4">
              <AlertCircle size={13} className="shrink-0 mt-px" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex gap-2.5 justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 rounded-lg text-sm font-mono text-foreground/40 border border-border
                hover:text-foreground/65 hover:border-foreground/[0.15] transition-colors disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isLoading}
              className="px-4 py-2 rounded-lg text-sm font-mono text-[#f87171] bg-[#f87171]/10
                border border-[#f87171]/20 hover:bg-[#f87171]/[0.18] transition-colors disabled:opacity-50
                flex items-center gap-1.5"
            >
              {isLoading ? (
                <>
                  <RefreshCw size={12} className="animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── User detail modal ───────────────────────────────────────────────────── */
function UserDetailModal({
  userId,
  onClose,
}: {
  userId: string;
  onClose: () => void;
}) {
  const { data: user, isLoading } = useQuery({
    queryKey: ["user-detail", userId],
    queryFn: () => usersApi.getById(userId),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl w-full max-w-sm mx-4 overflow-hidden shadow-2xl">
        <div className="h-[2px] bg-gradient-to-r from-transparent via-[#00ffb2]/40 to-transparent" />

        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-border">
          <h2 className="text-sm font-mono font-semibold text-foreground/85">
            User Details
          </h2>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            className="text-foreground/25 hover:text-foreground/60 transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        {isLoading ? (
          <div className="px-6 py-10 text-sm font-mono text-foreground/30 text-center">
            Loading...
          </div>
        ) : user ? (
          <div className="px-6 py-5 space-y-4">
            {/* Avatar + name */}
            <div className="flex items-center gap-3 pb-4 border-b border-border">
              <div className="w-11 h-11 rounded-full bg-[#00ffb2]/10 border border-[#00ffb2]/20 flex items-center justify-center shrink-0">
                <span className="text-base font-mono font-bold text-[#00ffb2]">
                  {(user.fullName || user.username).charAt(0).toUpperCase()}
                </span>
              </div>
              <div>
                <p className="text-sm font-mono font-semibold text-foreground/85">
                  {user.fullName || user.username}
                </p>
                <p className="text-xs font-mono text-foreground/35 mt-0.5">
                  @{user.username}
                </p>
              </div>
            </div>

            {/* Fields */}
            {(
              [
                { label: "ID", value: user.id },
                { label: "Email", value: user.email ?? "—" },
                { label: "Role", value: user.role },
                {
                  label: "Status",
                  value: user.isActive ? "Active" : "Inactive",
                  highlight: user.isActive,
                },
                {
                  label: "Created",
                  value: new Date(user.createdAt).toLocaleDateString("en-GB"),
                },
              ] as Array<{ label: string; value: string; highlight?: boolean }>
            ).map(({ label, value, highlight }) => (
              <div key={label} className="flex justify-between items-center">
                <span className="text-xs font-mono uppercase tracking-widest text-foreground/25">
                  {label}
                </span>
                <span
                  className={`text-sm font-mono truncate max-w-[200px] ${label === "ID" ? "text-foreground/30 text-[10px]" : highlight !== undefined ? (highlight ? "text-[#34d399]" : "text-[#f87171]/70") : "text-foreground/65"}`}
                >
                  {value}
                </span>
              </div>
            ))}

            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2 rounded-lg text-sm font-mono text-foreground/40 border border-border
                  hover:text-foreground/65 hover:border-foreground/[0.15] transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <div className="px-6 py-10 text-sm font-mono text-foreground/30 text-center">
            User not found.
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Create user modal ───────────────────────────────────────────────────── */
function CreateUserModal({
  onClose,
  onSuccess,
  onError: _onError,
}: {
  onClose: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState<CreateUserRequest>({
    username: "", email: "", fullName: "", password: "", role: "User",
  });
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { mutate, isPending } = useMutation({
    mutationFn: (data: CreateUserRequest) => usersApi.createUser(data),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["users"] });
      onSuccess(`User "${data.username}" created successfully.`);
      onClose();
    },
    onError: (err: unknown) => {
      setError((err as ApiError)?.message ?? "Failed to create user.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    mutate(form);
  };

  const patch = <K extends keyof CreateUserRequest>(k: K, v: CreateUserRequest[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl w-full max-w-sm mx-4 overflow-hidden shadow-2xl">
        <div className="h-[2px] bg-gradient-to-r from-transparent via-[#00ffb2]/40 to-transparent" />

        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <UserPlus size={14} className="text-[#00ffb2]" />
            <h2 className="text-sm font-mono font-semibold text-foreground/85">Create User</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            className="text-foreground/25 hover:text-foreground/60 transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-3">
          {[
            { id: "cu-username", label: "Username", key: "username" as const, type: "text", placeholder: "john_doe" },
            { id: "cu-fullname", label: "Full Name", key: "fullName" as const, type: "text", placeholder: "John Doe" },
            { id: "cu-email", label: "Email", key: "email" as const, type: "email", placeholder: "john@example.com" },
          ].map(({ id, label, key, type, placeholder }) => (
            <div key={id} className="space-y-1">
              <label htmlFor={id} className="block text-xs font-mono uppercase tracking-widest text-foreground/35">
                {label}
              </label>
              <input
                id={id}
                type={type}
                value={form[key] as string}
                onChange={(e) => patch(key, e.target.value)}
                placeholder={placeholder}
                required
                className="w-full px-3 py-2 rounded-lg text-sm font-mono bg-muted border border-border
                  text-foreground/80 placeholder:text-foreground/20
                  outline-none focus:border-[#00ffb2]/30 transition-colors"
              />
            </div>
          ))}

          {/* Password */}
          <div className="space-y-1">
            <label htmlFor="cu-pwd" className="block text-xs font-mono uppercase tracking-widest text-foreground/35">
              Password
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                <Lock size={13} className="text-foreground/20" />
              </div>
              <input
                id="cu-pwd"
                type={showPwd ? "text" : "password"}
                value={form.password}
                onChange={(e) => patch("password", e.target.value)}
                placeholder="••••••••"
                required
                className="w-full pl-9 pr-9 py-2 rounded-lg text-sm font-mono bg-muted border border-border
                  text-foreground/80 placeholder:text-foreground/20
                  outline-none focus:border-[#00ffb2]/30 transition-colors"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPwd((v) => !v)}
                className="absolute inset-y-0 right-0 flex items-center pr-3 text-foreground/25 hover:text-foreground/55 transition-colors"
              >
                {showPwd ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
            </div>
          </div>

          {/* Role */}
          <div className="space-y-1">
            <label htmlFor="cu-role" className="block text-xs font-mono uppercase tracking-widest text-foreground/35">
              Role
            </label>
            <select
              id="cu-role"
              value={form.role}
              onChange={(e) => patch("role", e.target.value as "Admin" | "User")}
              className="w-full px-3 py-2 rounded-lg text-sm font-mono bg-muted border border-border
                text-foreground/70 outline-none focus:border-[#00ffb2]/30 transition-colors"
            >
              <option value="User" className="bg-popover">User</option>
              <option value="Admin" className="bg-popover">Admin</option>
            </select>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-lg bg-[#f87171]/10 border border-[#f87171]/20 text-[#f87171] text-xs font-mono">
              <AlertCircle size={13} className="shrink-0 mt-px" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex gap-2.5 justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="px-4 py-2 rounded-lg text-sm font-mono text-foreground/40 border border-border
                hover:text-foreground/65 hover:border-foreground/[0.15] transition-colors disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-2 rounded-lg text-sm font-mono text-[#00ffb2] bg-[#00ffb2]/10
                border border-[#00ffb2]/20 hover:bg-[#00ffb2]/[0.18] transition-colors disabled:opacity-50
                flex items-center gap-1.5"
            >
              {isPending ? <><RefreshCw size={12} className="animate-spin" /> Creating...</> : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Edit user modal ─────────────────────────────────────────────────────── */
function EditUserModal({
  user,
  onClose,
  onSuccess,
  onError: _onError,
}: {
  user: UserDto;
  onClose: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState<UpdateUserRequest>({
    fullName: user.fullName ?? "",
    email: user.email ?? "",
  });
  const [formError, setFormError] = useState<string | null>(null);

  const { mutate, isPending } = useMutation({
    mutationFn: (data: UpdateUserRequest) => usersApi.updateUser(user.id, data),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["users"] });
      onSuccess(data.message ?? `User "${user.username}" updated.`);
      onClose();
    },
    onError: (err: unknown) => {
      setFormError((err as ApiError)?.message ?? "Failed to update user.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const payload: UpdateUserRequest = { fullName: form.fullName };
    if (form.email) payload.email = form.email;
    mutate(payload);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl w-full max-w-sm mx-4 overflow-hidden shadow-2xl">
        <div className="h-[2px] bg-gradient-to-r from-transparent via-[#38bdf8]/40 to-transparent" />

        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <Pencil size={13} className="text-[#38bdf8]" />
            <div>
              <h2 className="text-sm font-mono font-semibold text-foreground/85">Edit User</h2>
              <p className="text-xs font-mono text-foreground/30 mt-0.5">@{user.username}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} title="Close"
            className="text-foreground/25 hover:text-foreground/60 transition-colors">
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-3">
          <div className="space-y-1">
            <label htmlFor="eu-fullname" className="block text-xs font-mono uppercase tracking-widest text-foreground/35">
              Full Name
            </label>
            <input
              id="eu-fullname"
              type="text"
              value={form.fullName}
              onChange={(e) => setForm(f => ({ ...f, fullName: e.target.value }))}
              placeholder="John Doe"
              required
              className="w-full px-3 py-2 rounded-lg text-sm font-mono bg-muted border border-border
                text-foreground/80 placeholder:text-foreground/20
                outline-none focus:border-[#38bdf8]/30 transition-colors"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="eu-email" className="block text-xs font-mono uppercase tracking-widest text-foreground/35">
              Email
            </label>
            <input
              id="eu-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))}
              placeholder="john@example.com"
              className="w-full px-3 py-2 rounded-lg text-sm font-mono bg-muted border border-border
                text-foreground/80 placeholder:text-foreground/20
                outline-none focus:border-[#38bdf8]/30 transition-colors"
            />
          </div>

          {formError && (
            <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-lg bg-[#f87171]/10 border border-[#f87171]/20 text-[#f87171] text-xs font-mono">
              <AlertCircle size={13} className="shrink-0 mt-px" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex gap-2.5 justify-end pt-1">
            <button type="button" onClick={onClose} disabled={isPending}
              className="px-4 py-2 rounded-lg text-sm font-mono text-foreground/40 border border-border
                hover:text-foreground/65 hover:border-foreground/[0.15] transition-colors disabled:opacity-40">
              Cancel
            </button>
            <button type="submit" disabled={isPending}
              className="px-4 py-2 rounded-lg text-sm font-mono text-[#38bdf8] bg-[#38bdf8]/10
                border border-[#38bdf8]/20 hover:bg-[#38bdf8]/[0.18] transition-colors disabled:opacity-50
                flex items-center gap-1.5">
              {isPending
                ? <><RefreshCw size={12} className="animate-spin" /> Saving…</>
                : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Server permission modal ─────────────────────────────────────────────── */
function ServerPermissionModal({
  user,
  onClose,
  onSuccess,
  onError,
}: {
  user: UserDto;
  onClose: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const qc = useQueryClient();

  const { data: allServers = [], isLoading: loadingServers } = useQuery({
    queryKey: ["servers"],
    queryFn: () => serversApi.getAll(),
  });

  const { data: currentPerms = [], isLoading: loadingPerms } = useQuery({
    queryKey: ["user-server-permissions", user.id],
    queryFn: () => usersApi.getServerPermissions(user.id),
  });

  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (currentPerms.length > 0 || !loadingPerms) {
      setSelected(new Set(currentPerms));
    }
  }, [currentPerms, loadingPerms]);

  const toggle = (serverId: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(serverId) ? next.delete(serverId) : next.add(serverId);
      return next;
    });

  const { mutate, isPending } = useMutation({
    mutationFn: (ids: string[]) => usersApi.updateServerPermissions(user.id, ids),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["user-server-permissions", user.id] });
      onSuccess(data.message ?? "Server permissions updated.");
      onClose();
    },
    onError: (err: unknown) => {
      onError((err as ApiError)?.message ?? "Failed to update permissions.");
    },
  });

  const isLoading = loadingServers || loadingPerms;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl w-full max-w-sm mx-4 overflow-hidden shadow-2xl">
        <div className="h-[2px] bg-gradient-to-r from-transparent via-violet-500/40 to-transparent" />

        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <ShieldCheck size={14} className="text-violet-400" />
            <div>
              <h2 className="text-sm font-mono font-semibold text-foreground/85">Server Access</h2>
              <p className="text-xs font-mono text-foreground/30 mt-0.5">@{user.username}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} title="Close"
            className="text-foreground/25 hover:text-foreground/60 transition-colors">
            <X size={14} />
          </button>
        </div>

        <div className="px-6 py-4">
          {isLoading ? (
            <div className="py-8 text-center text-sm font-mono text-foreground/30">Loading...</div>
          ) : allServers.length === 0 ? (
            <div className="py-8 text-center text-sm font-mono text-foreground/30">No servers available.</div>
          ) : (
            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              {allServers.map((server) => {
                const checked = selected.has(server.id);
                return (
                  <label
                    key={server.id}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer
                      border transition-colors
                      ${checked
                        ? "bg-violet-500/[0.08] border-violet-500/25 text-foreground/80"
                        : "bg-transparent border-border text-foreground/45 hover:border-foreground/[0.15] hover:text-foreground/65"
                      }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(server.id)}
                      className="accent-violet-400 w-3.5 h-3.5 shrink-0"
                    />
                    <Server size={12} className={checked ? "text-violet-400" : "text-foreground/25"} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-mono truncate">{server.name}</p>
                      <p className="text-[10px] font-mono text-foreground/30 truncate">{server.ipAddress}</p>
                    </div>
                    {checked && (
                      <CheckCircle2 size={12} className="text-violet-400 shrink-0" />
                    )}
                  </label>
                );
              })}
            </div>
          )}

          <p className="text-[10px] font-mono text-foreground/25 mt-3">
            {selected.size} server{selected.size !== 1 ? "s" : ""} selected
          </p>
        </div>

        <div className="flex gap-2.5 justify-end px-6 pb-5">
          <button type="button" onClick={onClose} disabled={isPending}
            className="px-4 py-2 rounded-lg text-sm font-mono text-foreground/40 border border-border
              hover:text-foreground/65 hover:border-foreground/[0.15] transition-colors disabled:opacity-40">
            Cancel
          </button>
          <button
            type="button"
            disabled={isPending || isLoading}
            onClick={() => mutate([...selected])}
            className="px-4 py-2 rounded-lg text-sm font-mono text-violet-400 bg-violet-500/10
              border border-violet-500/20 hover:bg-violet-500/[0.18] transition-colors disabled:opacity-50
              flex items-center gap-1.5"
          >
            {isPending
              ? <><RefreshCw size={12} className="animate-spin" /> Saving…</>
              : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Reset password modal ────────────────────────────────────────────────── */
function ResetPasswordModal({
  user,
  onClose,
  onSuccess,
  onError: _onError,
}: {
  user: UserDto;
  onClose: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [newPwd, setNewPwd] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { mutate, isPending } = useMutation({
    mutationFn: () => authApi.resetPassword(user.id, { newPassword: newPwd }),
    onSuccess: () => {
      onSuccess(`Đã đặt lại mật khẩu cho "${user.username}".`);
      onClose();
    },
    onError: (err: unknown) => {
      setFormError((err as ApiError)?.message ?? "Không thể đặt lại mật khẩu.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd.length < 6) {
      setFormError("Mật khẩu phải có ít nhất 6 ký tự.");
      return;
    }
    setFormError(null);
    mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl w-full max-w-sm mx-4 overflow-hidden shadow-2xl">
        <div className="h-[2px] bg-gradient-to-r from-transparent via-amber-400/40 to-transparent" />

        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <KeyRound size={13} className="text-amber-400" />
            <div>
              <h2 className="text-sm font-mono font-semibold text-foreground/85">Đặt lại mật khẩu</h2>
              <p className="text-xs font-mono text-foreground/30 mt-0.5">@{user.username}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} title="Close"
            className="text-foreground/25 hover:text-foreground/60 transition-colors">
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-3">
          <div className="space-y-1">
            <label htmlFor="rp-pwd" className="block text-xs font-mono uppercase tracking-widest text-foreground/35">
              Mật khẩu mới
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                <Lock size={13} className="text-foreground/20" />
              </div>
              <input
                id="rp-pwd"
                type={showPwd ? "text" : "password"}
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full pl-9 pr-9 py-2 rounded-lg text-sm font-mono bg-muted border border-border
                  text-foreground/80 placeholder:text-foreground/20
                  outline-none focus:border-amber-400/30 transition-colors"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPwd((v) => !v)}
                className="absolute inset-y-0 right-0 flex items-center pr-3 text-foreground/25 hover:text-foreground/55 transition-colors"
              >
                {showPwd ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
            </div>
          </div>

          {formError && (
            <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-lg bg-[#f87171]/10 border border-[#f87171]/20 text-[#f87171] text-xs font-mono">
              <AlertCircle size={13} className="shrink-0 mt-px" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex gap-2.5 justify-end pt-1">
            <button type="button" onClick={onClose} disabled={isPending}
              className="px-4 py-2 rounded-lg text-sm font-mono text-foreground/40 border border-border
                hover:text-foreground/65 hover:border-foreground/[0.15] transition-colors disabled:opacity-40">
              Hủy
            </button>
            <button type="submit" disabled={isPending}
              className="px-4 py-2 rounded-lg text-sm font-mono text-amber-400 bg-amber-400/10
                border border-amber-400/20 hover:bg-amber-400/[0.18] transition-colors disabled:opacity-50
                flex items-center gap-1.5">
              {isPending ? <><RefreshCw size={12} className="animate-spin" /> Đang lưu…</> : "Xác nhận"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Inline role select ──────────────────────────────────────────────────── */
function RoleSelect({
  userId,
  currentRole,
  onSuccess,
  onError,
}: {
  userId: string;
  currentRole: string;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const [pendingRole, setPendingRole] = useState<"Admin" | "User" | null>(null);

  const { mutate, isPending } = useMutation({
    mutationFn: (role: "Admin" | "User") => usersApi.changeRole(userId, role),
    onSuccess: (data, role) => {
      qc.invalidateQueries({ queryKey: ["users"] });
      onSuccess(data.message ?? `Role updated to ${role}.`);
      setPendingRole(null);
    },
    onError: (err: unknown) => {
      onError((err as ApiError)?.message ?? "Failed to update role.");
      setPendingRole(null);
    },
  });

  return (
    <>
      <select
        disabled={isPending}
        value={currentRole}
        onChange={(e) => setPendingRole(e.target.value as "Admin" | "User")}
        title="Change role"
        className="px-2 py-1 text-xs font-mono rounded-lg bg-muted border border-border
          text-foreground/60 outline-none focus:border-[#00ffb2]/30 transition-colors
          disabled:opacity-40 cursor-pointer hover:border-foreground/[0.15]"
      >
        <option value="Admin" className="bg-popover">Admin</option>
        <option value="User" className="bg-popover">User</option>
      </select>

      {pendingRole && (
        <ConfirmModal
          title="Change Role"
          message={<>Change role to <strong className="text-foreground/80">{pendingRole}</strong>?</>}
          confirmLabel="Confirm"
          isLoading={isPending}
          onConfirm={() => mutate(pendingRole)}
          onClose={() => setPendingRole(null)}
        />
      )}
    </>
  );
}

/* ── Inline status toggle ────────────────────────────────────────────────── */
function StatusToggle({
  userId,
  isActive,
  onSuccess,
  onError,
}: {
  userId: string;
  isActive: boolean;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const [pendingActive, setPendingActive] = useState<boolean | null>(null);

  const { mutate, isPending } = useMutation({
    mutationFn: (val: boolean) => usersApi.changeStatus(userId, val),
    onSuccess: (data, val) => {
      qc.invalidateQueries({ queryKey: ["users"] });
      onSuccess(data.message ?? `User ${val ? "activated" : "deactivated"}.`);
      setPendingActive(null);
    },
    onError: (err: unknown) => {
      onError((err as ApiError)?.message ?? "Failed to update status.");
      setPendingActive(null);
    },
  });

  const nextActive = !isActive;

  return (
    <>
      <button
        type="button"
        disabled={isPending}
        onClick={() => setPendingActive(nextActive)}
        title={isActive ? "Click to deactivate" : "Click to activate"}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full
          transition-colors disabled:opacity-40 cursor-pointer
          ${isActive ? "bg-[#34d399]/20 border border-[#34d399]/30" : "bg-foreground/[0.06] border border-foreground/[0.10]"}`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full shadow transition-transform
            ${isActive ? "translate-x-[18px] bg-[#34d399]" : "translate-x-0.5 bg-foreground/30"}`}
        />
      </button>

      {pendingActive !== null && (
        <ConfirmModal
          title={pendingActive ? "Activate User" : "Deactivate User"}
          message={pendingActive ? "Activate this user?" : "Deactivate this user? They will not be able to log in."}
          confirmLabel="Confirm"
          danger={!pendingActive}
          isLoading={isPending}
          onConfirm={() => mutate(pendingActive)}
          onClose={() => setPendingActive(null)}
        />
      )}
    </>
  );
}

const PAGE_SIZE = 20;

/* ── Page ────────────────────────────────────────────────────────────────── */
export default function AdminUsersPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "inactive">("");
  const [toast, setToast] = useState<ToastState | null>(null);
  const [viewUserId, setViewUserId] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<UserDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserDto | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [permTarget, setPermTarget] = useState<UserDto | null>(null);
  const [resetTarget, setResetTarget] = useState<UserDto | null>(null);

  const showToast = (type: "success" | "error", message: string) =>
    setToast({ type, message });

  const statusParam: UsersFilter["status"] =
    statusFilter === "active" ? true : statusFilter === "inactive" ? false : undefined;

  const filter: UsersFilter = {
    page,
    pageSize: PAGE_SIZE,
    ...(search     ? { search }              : {}),
    ...(roleFilter ? { role: roleFilter }    : {}),
    ...(statusParam !== undefined ? { status: statusParam } : {}),
  };

  const { data, isFetching, refetch } = useQuery({
    queryKey: ["users", filter],
    queryFn: () => usersApi.getAll(filter),
    placeholderData: (prev) => prev,
  });

  const users     = data?.items ?? [];
  const totalPages = data?.totalPages ?? 1;

  const applyFilter = (patch: Partial<{ search: string; role: string; status: "" | "active" | "inactive" }>) => {
    setPage(1);
    if ("search" in patch) setSearch(patch.search ?? "");
    if ("role"   in patch) setRoleFilter(patch.role ?? "");
    if ("status" in patch) setStatusFilter(patch.status ?? "");
  };

  const { mutate: doDelete, isPending: isDeleting } = useMutation({
    mutationFn: (id: string) => usersApi.deleteUser(id),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["users"] });
      setDeleteTarget(null);
      setDeleteError(null);
      showToast("success", data.message ?? "User deleted successfully.");
    },
    onError: (err: unknown) => {
      setDeleteError((err as ApiError)?.message ?? "Failed to delete user.");
    },
  });

  return (
    <div className="flex-1 overflow-y-auto bg-background px-8 py-10">
      <div className="servers-bg-grid" />
      <div className="relative">
        <p className="text-xs font-mono uppercase tracking-[0.2em] text-foreground/25 mb-2">
          Admin
        </p>

        <div className="flex items-end justify-between mb-6">
          <h1 className="text-2xl font-bold text-foreground/90">Users</h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-mono
                text-[#00ffb2] border border-[#00ffb2]/20 bg-[#00ffb2]/[0.07]
                hover:bg-[#00ffb2]/[0.14] transition-colors"
            >
              <UserPlus size={12} />
              Create User
            </button>
            <button
              type="button"
              onClick={() => refetch()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-mono
                text-foreground/40 border border-border hover:text-foreground/70 hover:border-foreground/[0.15] transition-colors"
            >
              <RefreshCw size={12} className={isFetching ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 mb-5 flex-wrap">
          <div className="relative">
            <Search
              size={12}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/25 pointer-events-none"
            />
            <input
              type="text"
              value={search}
              placeholder="Search user..."
              onChange={(e) => applyFilter({ search: e.target.value })}
              className="pl-8 pr-3 py-1.5 w-48 text-sm font-mono rounded-lg bg-muted border border-border
                text-foreground/70 placeholder:text-foreground/20 outline-none focus:border-[#00ffb2]/30 transition-colors"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => applyFilter({ role: e.target.value })}
            title="Filter by role"
            className="px-3 py-1.5 text-sm font-mono rounded-lg bg-muted border border-border
              text-foreground/55 outline-none focus:border-[#00ffb2]/30 transition-colors"
          >
            <option value="" className="bg-popover">
              All roles
            </option>
            <option value="Admin" className="bg-popover">
              Admin
            </option>
            <option value="User" className="bg-popover">
              User
            </option>
          </select>

          <div className="flex rounded-lg border border-border overflow-hidden">
            {(["", "active", "inactive"] as const).map((s) => (
              <button
                type="button"
                key={s}
                onClick={() => applyFilter({ status: s })}
                className={`px-3 py-1.5 text-sm font-mono transition-colors
                  ${statusFilter === s ? "bg-foreground/[0.08] text-foreground/80" : "text-foreground/30 hover:text-foreground/55 hover:bg-muted"}`}
              >
                {s ? s.charAt(0).toUpperCase() + s.slice(1) : "All"}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="rounded-2xl bg-card border border-border overflow-hidden">
          <div className="h-[2px] bg-gradient-to-r from-transparent via-[#00ffb2]/40 to-transparent" />

          {/* Header */}
          <div className="grid grid-cols-[1fr_130px_110px_72px_110px_36px_36px_36px_36px] gap-3 px-5 py-2.5 border-b border-border">
            {["User", "Created", "Role", "Active", "Details", "", "", "", ""].map((h) => (
              <span
                key={h}
                className="text-xs font-mono uppercase tracking-[0.18em] text-foreground/25"
              >
                {h}
              </span>
            ))}
          </div>

          {users.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-16">
              <Users size={28} className="text-foreground/10" />
              <p className="text-sm font-mono text-foreground/20">
                {isFetching ? "Loading..." : "No users found."}
              </p>
            </div>
          ) : (
            users.map((user) => (
              <div
                key={user.id}
                className="grid grid-cols-[1fr_130px_110px_72px_110px_36px_36px_36px_36px] gap-3 px-5 py-3
                  border-b border-border/50 last:border-0 hover:bg-foreground/[0.02] transition-colors items-center"
              >
                {/* User info */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-7 h-7 rounded-full bg-[#00ffb2]/10 border border-[#00ffb2]/20
                    flex items-center justify-center shrink-0"
                  >
                    <span className="text-[11px] font-mono font-bold text-[#00ffb2]">
                      {(user.fullName || user.username)
                        .charAt(0)
                        .toUpperCase()}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-mono text-foreground/75 truncate">
                      {user.fullName || user.username}
                    </p>
                    <p className="text-xs font-mono text-foreground/30 truncate">
                      @{user.username}
                    </p>
                  </div>
                </div>

                {/* Created */}
                <span className="text-xs font-mono text-foreground/30">
                  {new Date(user.createdAt).toLocaleDateString("en-GB")}
                </span>

                {/* Role */}
                <RoleSelect
                  userId={user.id}
                  currentRole={user.role}
                  onSuccess={(m) => showToast("success", m)}
                  onError={(m) => showToast("error", m)}
                />

                {/* Status toggle */}
                <StatusToggle
                  userId={user.id}
                  isActive={user.isActive}
                  onSuccess={(m) => showToast("success", m)}
                  onError={(m) => showToast("error", m)}
                />

                {/* View details */}
                <button
                  type="button"
                  onClick={() => setViewUserId(user.id)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono
                    text-foreground/40 border border-border hover:text-foreground/70 hover:border-foreground/[0.15]
                    transition-colors w-fit"
                >
                  <Eye size={11} />
                  Details
                </button>

                {/* Edit */}
                <button
                  type="button"
                  onClick={() => setEditTarget(user)}
                  title="Edit user"
                  className="flex items-center justify-center w-7 h-7 rounded-lg text-foreground/20
                    border border-border hover:text-[#38bdf8] hover:border-[#38bdf8]/25
                    hover:bg-[#38bdf8]/[0.07] transition-colors"
                >
                  <Pencil size={12} />
                </button>

                {/* Server access */}
                <button
                  type="button"
                  onClick={() => setPermTarget(user)}
                  title={user.role === "Admin" ? "Admin has full access" : "Manage server access"}
                  disabled={user.role === "Admin"}
                  className="flex items-center justify-center w-7 h-7 rounded-lg text-foreground/20
                    border border-border hover:text-violet-400 hover:border-violet-400/25
                    hover:bg-violet-400/[0.07] transition-colors disabled:opacity-25 disabled:cursor-not-allowed"
                >
                  <ShieldCheck size={12} />
                </button>

                {/* Reset password */}
                <button
                  type="button"
                  onClick={() => setResetTarget(user)}
                  title="Đặt lại mật khẩu"
                  className="flex items-center justify-center w-7 h-7 rounded-lg text-foreground/20
                    border border-border hover:text-amber-400 hover:border-amber-400/25
                    hover:bg-amber-400/[0.07] transition-colors"
                >
                  <KeyRound size={12} />
                </button>

                {/* Delete */}
                <button
                  type="button"
                  onClick={() => {
                    setDeleteTarget(user);
                    setDeleteError(null);
                  }}
                  title="Delete user"
                  className="flex items-center justify-center w-7 h-7 rounded-lg text-foreground/20
                    border border-border hover:text-[#f87171] hover:border-[#f87171]/25
                    hover:bg-[#f87171]/[0.07] transition-colors"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between mt-3">
          <span className="text-xs font-mono text-foreground/25">
            {data ? `${data.total} user${data.total !== 1 ? "s" : ""} · trang ${page} / ${totalPages}` : ""}
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                title="Previous page"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="p-1.5 rounded-lg border border-border text-foreground/40 hover:text-foreground/70 disabled:opacity-30 transition-colors"
              >
                <ChevronLeft size={13} />
              </button>
              <button
                type="button"
                title="Next page"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-border text-foreground/40 hover:text-foreground/70 disabled:opacity-30 transition-colors"
              >
                <ChevronRight size={13} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {viewUserId && (
        <UserDetailModal
          userId={viewUserId}
          onClose={() => setViewUserId(null)}
        />
      )}

      {editTarget && (
        <EditUserModal
          user={editTarget}
          onClose={() => setEditTarget(null)}
          onSuccess={(m) => { showToast("success", m); setEditTarget(null); }}
          onError={(m) => showToast("error", m)}
        />
      )}

      {deleteTarget && (
        <DeleteModal
          user={deleteTarget}
          onConfirm={() => doDelete(deleteTarget.id)}
          onClose={() => {
            setDeleteTarget(null);
            setDeleteError(null);
          }}
          isLoading={isDeleting}
          error={deleteError}
        />
      )}

      {showCreateModal && (
        <CreateUserModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={(m) => showToast("success", m)}
          onError={(m) => showToast("error", m)}
        />
      )}

      {permTarget && (
        <ServerPermissionModal
          user={permTarget}
          onClose={() => setPermTarget(null)}
          onSuccess={(m) => { showToast("success", m); setPermTarget(null); }}
          onError={(m) => showToast("error", m)}
        />
      )}

      {resetTarget && (
        <ResetPasswordModal
          user={resetTarget}
          onClose={() => setResetTarget(null)}
          onSuccess={(m) => { showToast("success", m); setResetTarget(null); }}
          onError={(m) => showToast("error", m)}
        />
      )}

      {toast && <Toast toast={toast} onClose={() => setToast(null)} />}
    </div>
  );
}
