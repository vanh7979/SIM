import axios from 'axios';
import { useAuthStore } from '@/store/authStore';
import { toast } from '@/store/toastStore';

function isTokenExpired(token: string): boolean {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64)) as Record<string, unknown>;
    if (typeof payload['exp'] !== 'number') return false;
    return payload['exp'] * 1000 < Date.now();
  } catch {
    return false;
  }
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8081',
  timeout: 15_000,
  headers: {},
});

// ─── Request interceptor — đính JWT vào mọi request ──────────────────────────
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    if (isTokenExpired(token)) {
      useAuthStore.getState().logout();
      toast.error('Session expired. Please log in again.');
      setTimeout(() => window.location.replace('/login'), 1500);
      return Promise.reject({ message: 'Token expired', statusCode: 401 });
    }
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ─── Response interceptor — chuẩn hóa lỗi về ApiError shape ─────────────────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token rejected by server → logout + redirect
      useAuthStore.getState().logout();
      toast.error('Session expired. Please log in again.');
      setTimeout(() => window.location.replace('/login'), 1500);
    }

    const message: string =
      error.response?.data?.message ??
      error.response?.data ??
      error.message ??
      'An unexpected error occurred';

    return Promise.reject({ message, statusCode: error.response?.status });
  }
);

export default api;
