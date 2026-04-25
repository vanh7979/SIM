import api from './axiosInstance';

/* ── DTOs ─────────────────────────────────────────────────────────────────── */
export interface AuditLogDto {
  id: string;
  timestamp: string;          // ISO 8601
  username: string;
  userId: string | null;
  action: string;             // e.g. "LOGIN_SUCCESS", "CONTAINER_STOP"
  category: string;           // e.g. "AUTH", "CONTAINER", "FILE"
  status: 'success' | 'failed';
  serverId: string | null;
  serverName: string | null;
  resource: string | null;
  metadata: string | null;    // JSON string
  ipAddress: string | null;
}

export interface AuditLogsResult {
  items: AuditLogDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AuditLogsFilter {
  page?: number;
  pageSize?: number;
  search?: string;   // tìm trong: username, action, serverName
  category?: string;
  serverId?: string;
  status?: string;
  from?: string;     // ISO 8601
  to?: string;       // ISO 8601
}

/* ── API ──────────────────────────────────────────────────────────────────── */
export const auditLogsApi = {
  getLogs: (filter?: AuditLogsFilter) =>
    api.get<AuditLogsResult>('/audit-logs', { params: filter }).then((r) => r.data),
};
