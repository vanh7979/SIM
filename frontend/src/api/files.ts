import api from './axiosInstance';
import type { FileItem } from '@/types';

export const filesApi = {
  list: (serverId: string, path: string = '/opt') =>
    api.get<FileItem[]>('/files', { params: { serverId, path } }).then((r) => r.data),

  read: (serverId: string, path: string) =>
    api
      .get<{ content: string }>('/files/read', { params: { serverId, path } })
      .then((r) => r.data.content),

  write: (serverId: string, path: string, content: string) =>
    api.post<{ message: string }>('/files/write', { serverId, path, content }).then((r) => r.data),

  mkdir: (serverId: string, path: string) =>
    api.post<{ message: string }>('/files/mkdir', { serverId, path }).then((r) => r.data),

  delete: (serverId: string, path: string) =>
    api.delete<{ message: string }>('/files', { params: { serverId, path } }).then((r) => r.data),

  rename: (serverId: string, path: string, newName: string) =>
    api.put<{ message: string }>('/files/rename', { serverId, path, newName }).then((r) => r.data),

  download: (serverId: string, path: string) =>
    api.get<Blob>('/files/download', { params: { serverId, path }, responseType: 'blob' }).then((r) => {
      const disposition: string = r.headers['content-disposition'] ?? '';
      const filename = disposition.match(/filename="?([^";\r\n]+)"?/)?.[1]
        ?? path.split('/').pop()
        ?? 'download';
      return { blob: r.data, filename };
    }),

  upload: (serverId: string, path: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api
      .post<{ message: string; size: number }>('/files/upload', form, { params: { serverId, path } })
      .then((r) => r.data);
  },
};
