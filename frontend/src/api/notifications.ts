import api from './axiosInstance';

export interface TestNotificationRequest {
  type: 'Email' | 'Telegram';
  target: string;
}

export const notificationsApi = {
  sendTest: (type: 'Email' | 'Telegram', target: string) =>
    api.post<{ message: string }>('/notifications/test', { type, target } satisfies TestNotificationRequest).then((r) => r.data),
};
