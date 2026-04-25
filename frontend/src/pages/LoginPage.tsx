import { useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { Terminal, User, Lock, Eye, EyeOff, Loader2 } from "lucide-react";
import { authApi } from "@/api/auth";
import { useAuthStore } from "@/store/authStore";
import type { ApiError } from "@/types";

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const setAuth  = useAuthStore((s) => s.setAuth);
  const token    = useAuthStore((s) => s.token);
  const navigate = useNavigate();

  // Already authenticated → skip login screen
  if (token) return <Navigate to="/servers" replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const { accessToken, user } = await authApi.login({ username, password });
      setAuth(accessToken, user ?? null);
      navigate("/servers", { replace: true });
    } catch (err) {
      const message = (err as ApiError).message ?? "Login failed. Please try again.";
      console.error("[Login]", err);
      alert(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#080808] flex items-center justify-center overflow-hidden">

      {/* Dot-grid background */}
      <div
        className="absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage:
            "radial-gradient(circle, #ffffff 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      {/* Radial vignette glow — centered */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_50%,rgba(0,255,180,0.06),transparent_70%)]" />

      {/* Animated scan line */}
      <div
        className="absolute inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#00ffb2]/30 to-transparent"
        style={{ animation: "scanline 6s linear infinite", top: 0 }}
      />

      {/* Card */}
      <div className="relative z-10 w-full max-w-sm mx-4">

        {/* Outer glow ring */}
        <div className="absolute -inset-[1px] rounded-2xl bg-gradient-to-b from-[#00ffb2]/20 via-white/5 to-transparent pointer-events-none" />

        <div className="relative rounded-2xl bg-[#0f0f0f] border border-white/[0.08] shadow-2xl overflow-hidden">

          {/* Top accent bar */}
          <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#00ffb2]/60 to-transparent" />

          {/* Header */}
          <div className="px-8 pt-8 pb-6 text-center">
            {/* Icon badge */}
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-white/[0.04] border border-white/[0.08] mb-5 relative">
              <Terminal size={26} className="text-[#00ffb2]" strokeWidth={1.5} />
              {/* Pulse dot */}
              <span
                className="absolute top-2 right-2 block w-1.5 h-1.5 rounded-full bg-[#00ffb2]"
                style={{ animation: "pulse-dot 2s ease-in-out infinite" }}
              />
            </div>

            <h1 className="text-white text-xl font-semibold tracking-tight leading-tight">
              Sign in to SIM
            </h1>
            <p className="text-white/30 text-sm mt-1.5 font-mono tracking-widest uppercase">
              Server Infrastructure Monitoring and Management System
            </p>
          </div>

          {/* Divider */}
          <div className="mx-8 h-[1px] bg-white/[0.06]" />

          {/* Form */}
          <form onSubmit={handleSubmit} className="px-8 py-7 space-y-4">

            {/* Username */}
            <div className="space-y-1.5">
              <label
                htmlFor="username"
                className="block text-[12px] font-medium text-white/40 uppercase tracking-widest font-mono"
              >
                Username
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
                  <User
                    size={15}
                    className="text-white/25 group-focus-within:text-[#00ffb2] transition-colors duration-200"
                  />
                </div>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  autoComplete="username"
                  required
                  disabled={isLoading}
                  className="
                    w-full pl-10 pr-4 py-3 rounded-lg text-[14px]
                    bg-white/[0.04] border border-white/[0.08]
                    text-white placeholder:text-white/20
                    outline-none
                    focus:border-[#00ffb2]/40 focus:bg-white/[0.06]
                    focus:shadow-[0_0_0_3px_rgba(0,255,178,0.07)]
                    disabled:opacity-50 disabled:cursor-not-allowed
                    transition-all duration-200
                    font-mono
                  "
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="block text-[12px] font-medium text-white/40 uppercase tracking-widest font-mono"
              >
                Password
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
                  <Lock
                    size={15}
                    className="text-white/25 group-focus-within:text-[#00ffb2] transition-colors duration-200"
                  />
                </div>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                  disabled={isLoading}
                  className="
                    w-full pl-10 pr-11 py-3 rounded-lg text-[14px]
                    bg-white/[0.04] border border-white/[0.08]
                    text-white placeholder:text-white/20
                    outline-none
                    focus:border-[#00ffb2]/40 focus:bg-white/[0.06]
                    focus:shadow-[0_0_0_3px_rgba(0,255,178,0.07)]
                    disabled:opacity-50 disabled:cursor-not-allowed
                    transition-all duration-200
                    font-mono tracking-widest
                  "
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-white/25 hover:text-white/60 transition-colors duration-150"
                  tabIndex={-1}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {/* Submit button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading || !username || !password}
                className="
                  relative w-full py-3 px-4 rounded-lg
                  text-[14px] font-semibold font-mono
                  overflow-hidden
                  bg-[#00ffb2] text-[#060a08]
                  hover:bg-[#00e6a0]
                  active:scale-[0.98]
                  disabled:opacity-50 disabled:cursor-not-allowed
                  transition-all duration-200
                  shadow-[0_0_20px_rgba(0,255,178,0.2)]
                  hover:shadow-[0_0_28px_rgba(0,255,178,0.35)]
                  group
                "
              >
                {/* Shimmer overlay */}
                <span
                  className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
                  style={{
                    background:
                      "linear-gradient(105deg,transparent 40%,rgba(255,255,255,0.18) 50%,transparent 60%)",
                    backgroundSize: "200% 100%",
                    animation: "shimmer 1.8s linear infinite",
                  }}
                />

                <span className="relative flex items-center justify-center gap-2">
                  {isLoading ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      Authenticating...
                    </>
                  ) : (
                    "Sign In"
                  )}
                </span>
              </button>
            </div>

          </form>

          {/* Footer */}
          <div className="px-8 pb-7">
            <div className="flex items-center justify-center gap-2 text-white/15 text-xs font-mono">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#00ffb2]/60" />
              <span>SIM v2.0 · Secure Connection</span>
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#00ffb2]/60" />
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}
