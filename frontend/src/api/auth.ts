import api from './axiosInstance';
import type { LoginRequest, LoginResponse } from '@/types';

export interface ChangePasswordBody { oldPassword: string; newPassword: string }
export interface ResetPasswordBody  { newPassword: string }

export const authApi = {
  login: (body: LoginRequest) =>
    api.post<LoginResponse>('/auth/login', body).then(r => r.data),

  register: (body: LoginRequest & { role: string }) =>
    api.post('/auth/register', body).then(r => r.data),

  getMe: () =>
    api.get<{ id: string; username: string; fullName?: string; role: string; email: string }>('/auth/me')
      .then(r => r.data),

  changePassword: (body: ChangePasswordBody) =>
    api.put<{ message: string }>('/auth/change-password', body).then(r => r.data),

  resetPassword: (userId: string, body: ResetPasswordBody) =>
    api.put<{ message: string }>(`/auth/reset-password/${userId}`, body).then(r => r.data),
};
