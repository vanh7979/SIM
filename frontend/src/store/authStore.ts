import { create } from 'zustand';
import type { User } from '@/types';

interface AuthState {
  token: string | null;
  user: User | null;
  setAuth: (token: string, user: User | null) => void;
  logout: () => void;
}

const SESSION_KEY = 'auth';

/* ── JWT decode (no external lib) ───────────────────────────────────────── */
const MS_ROLE_CLAIM = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join(''),
    );
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function normalizeRole(raw: unknown): 'Admin' | 'User' {
  if (typeof raw !== 'string') return 'User';
  return raw.toLowerCase() === 'admin' ? 'Admin' : 'User';
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(s: unknown): boolean {
  return typeof s === 'string' && UUID_RE.test(s);
}

/** Pick the first non-UUID string from a list of candidates. */
function firstReadable(...candidates: unknown[]): string {
  for (const c of candidates) {
    if (typeof c === 'string' && c.length > 0 && !isUuid(c)) return c;
  }
  return 'Unknown';
}

/** Build a User object from server data + JWT fallback */
export function extractUser(serverUser: User | null, token: string): User {
  const payload = decodeJwtPayload(token);

  if (serverUser) {
    const fullName =
      serverUser.fullName ||
      (payload ? (payload['name'] as string) || (payload['given_name'] as string) : undefined) ||
      undefined;
    // If the server-supplied username is a UUID, prefer JWT readable claims
    const username = isUuid(serverUser.username)
      ? firstReadable(
          payload?.['name'],
          payload?.['preferred_username'],
          payload?.['given_name'],
          payload?.['email'],
          serverUser.email,
        )
      : serverUser.username;
    return { ...serverUser, username, fullName, role: normalizeRole(serverUser.role) };
  }

  // Fallback: decode from JWT only
  if (!payload) return { id: '', username: 'Unknown', role: 'User', email: '' };

  const role = normalizeRole(
    payload[MS_ROLE_CLAIM] ?? payload['role'] ?? payload['Role'],
  );
  const id = (payload['nameid'] as string) ?? (payload['sub'] as string) ?? '';

  // .NET often puts the user ID in unique_name/sub — skip if UUID
  const username = firstReadable(
    payload['unique_name'],
    payload['name'],
    payload['preferred_username'],
    payload['given_name'],
    payload['email'],
    payload['sub'],
  );

  const fullName =
    (!isUuid(payload['name']) ? (payload['name'] as string) : undefined) ||
    (!isUuid(payload['given_name']) ? (payload['given_name'] as string) : undefined) ||
    undefined;

  const email = (payload['email'] as string) ?? '';

  return { id, username, fullName, role, email };
}

/* ── Session persistence ─────────────────────────────────────────────────── */
function isTokenExpired(token: string): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload['exp'] !== 'number') return false;
  return payload['exp'] * 1000 < Date.now();
}

function loadSession(): { token: string | null; user: User | null } {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return { token: null, user: null };
    const parsed = JSON.parse(raw) as { token: string | null; user: User | null };
    if (parsed.token && isTokenExpired(parsed.token)) {
      localStorage.removeItem(SESSION_KEY);
      return { token: null, user: null };
    }
    return parsed;
  } catch {
    return { token: null, user: null };
  }
}

/* ── Store ───────────────────────────────────────────────────────────────── */
export const useAuthStore = create<AuthState>()((set) => ({
  ...loadSession(),

  setAuth: (token, user) => {
    const resolved = extractUser(user, token);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ token, user: resolved }));
    set({ token, user: resolved });
  },

  logout: () => {
    localStorage.removeItem(SESSION_KEY);
    set({ token: null, user: null });
  },
}));

// Selector helpers
export const selectToken            = (s: AuthState) => s.token;
export const selectUser             = (s: AuthState) => s.user;
export const selectRole             = (s: AuthState) => s.user?.role ?? null;
export const selectIsAuthenticated  = (s: AuthState) => s.token !== null;
