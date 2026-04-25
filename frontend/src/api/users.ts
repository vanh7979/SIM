import api from './axiosInstance';

/* ── DTOs ─────────────────────────────────────────────────────────────────── */
export interface UserDto {
  id: string;
  username: string;
  fullName: string;
  email?: string;
  role: string;
  isActive: boolean;
  createdAt: string; // ISO 8601
}

export interface UsersResult {
  items: UserDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface UsersFilter {
  search?: string;   // tìm trong: username, fullName, email
  role?: string;
  status?: boolean;
  page?: number;
  pageSize?: number;
}

export interface CreateUserRequest {
  username: string;
  email: string;
  fullName: string;
  password: string;
  role: 'Admin' | 'User';
}

export interface UpdateMeRequest {
  fullName?: string;
  email?: string;
}

export interface UpdateUserRequest {
  fullName: string;
  email?: string;
}

/* ── API ──────────────────────────────────────────────────────────────────── */
export const usersApi = {
  getAll: (filter?: UsersFilter) =>
    api.get<UsersResult>('/users', { params: filter }).then(r => r.data),

  getById: (id: string) =>
    api.get<UserDto>(`/users/${id}`).then(r => r.data),

  createUser: (data: CreateUserRequest) =>
    api.post<UserDto>('/users', data).then(r => r.data),

  updateMe: (data: UpdateMeRequest) =>
    api.patch<{ message: string }>('/users/me', data).then(r => r.data),

  updateUser: (id: string, data: UpdateUserRequest) =>
    api.put<{ message: string }>(`/users/${id}`, data).then(r => r.data),

  changeRole: (id: string, role: 'Admin' | 'User') =>
    api.put<{ message: string }>(`/users/${id}/role`, { role }).then(r => r.data),

  changeStatus: (id: string, isActive: boolean) =>
    api.put<{ message: string }>(`/users/${id}/status`, { isActive }).then(r => r.data),

  deleteUser: (id: string) =>
    api.delete<{ message: string }>(`/users/${id}`).then(r => r.data),

  getServerPermissions: (id: string) =>
    api.get<string[]>(`/users/${id}/server-permissions`).then(r => r.data),

  updateServerPermissions: (id: string, serverIds: string[]) =>
    api.put<{ message: string }>(`/users/${id}/server-permissions`, serverIds).then(r => r.data),
};
