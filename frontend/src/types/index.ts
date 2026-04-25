// ─── Auth ────────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  username: string;
  fullName?: string;
  email: string;
  role: 'Admin' | 'User';
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  expiresIn?: number;
  user?: User;
}

// ─── Server ──────────────────────────────────────────────────────────────────

export interface ServerMetrics {
  cpu: number | null;
  memory: number | null;
  disk: number | null;
  loadAvg1m: number | null;
  uptimeSeconds: number | null;
}

export interface ServerAssignment {
  fullName: string;
}

export interface Server {
  id: string;
  name: string;
  ipAddress: string;
  role: string;
  status: 'UP' | 'DOWN' | 'UNKNOWN';
  metrics: ServerMetrics;
  assignedTo?: string;
  assignments?: ServerAssignment[];
}

// ─── Process ─────────────────────────────────────────────────────────────────

export interface Process {
  pid: number;
  user: string;
  command: string;
  cpu: number;
  memory: number;
}

// ─── Container ───────────────────────────────────────────────────────────────

export interface Container {
  id: string;
  name: string;
  status: string;
  state: string;
}

// ─── Service ─────────────────────────────────────────────────────────────────

export interface Service {
  name: string;
  load: string;
  active: string;
  status: string;
  description: string;
}

// ─── File Explorer ───────────────────────────────────────────────────────────

export interface FileItem {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  extension: string;
  children?: FileItem[];
}

// ─── API Response ────────────────────────────────────────────────────────────

export interface ApiError {
  message: string;
  statusCode?: number;
}
