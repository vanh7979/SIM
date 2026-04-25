import api from './axiosInstance';
import type { Server } from '@/types';

// ─── DTOs ─────────────────────────────────────────────────────────────────────

export interface ServerAssignment {
  userId: string;
  fullName: string;
}

export interface ServerDto {
  id: string;
  name: string;
  ipAddress: string;
  internalIp: string;
  role: string;
  jobName: string;
  agentPort: number;
  isActive: boolean;
  assignments?: ServerAssignment[];
}

export interface CreateServerRequest {
  name: string;
  ipAddress: string;
  internalIp: string;
  role: string;
  jobName: string;
  agentPort: number;
}

export interface UpdateServerRequest {
  id: string;
  name: string;
  ipAddress: string;
  internalIp: string;
  role: string;
  jobName: string;
  agentPort: number;
  isActive: boolean;
  assignedUserIds: string[];
}

export interface TestConnectionRequest {
  internalIp: string;
  agentPort: number;
}

export interface TestConnectionResponse {
  success: boolean;
  message?: string;
}

// ─── API ──────────────────────────────────────────────────────────────────────

export const serversApi = {
  // Used by monitoring pages
  getStatus: () =>
    api.get<Server[]>('/metrics/status').then((r) => r.data),

  getServerMetrics: (serverId: string) =>
    api.get<Server>(`/metrics/${serverId}`).then((r) => r.data),

  // List servers from DB (supports optional filters)
  getServers: (isActive?: boolean, role?: string) => {
    const params: Record<string, string> = {};
    if (isActive !== undefined) params.isActive = String(isActive);
    if (role) params.role = role;
    return api.get<ServerDto[]>('/servers', { params }).then((r) => r.data);
  },

  // Admin CRUD
  getAll: () =>
    api.get<ServerDto[]>('/servers').then((r) => r.data),

  getById: (id: string) =>
    api.get<ServerDto>(`/servers/${id}`).then((r) => r.data),

  testConnection: (ip: string, port: number) =>
    api
      .post<TestConnectionResponse>('/servers/test-connection', {
        internalIp: ip,
        agentPort: port,
      } satisfies TestConnectionRequest)
      .then((r) => r.data),

  createServer: (data: CreateServerRequest) =>
    api.post<ServerDto>('/servers', data).then((r) => r.data),

  updateServer: (id: string, data: UpdateServerRequest) =>
    api.put<ServerDto>(`/servers/${id}`, data).then((r) => r.data),

  deleteServer: (id: string) =>
    api.delete(`/servers/${id}`).then((r) => r.data),
};
