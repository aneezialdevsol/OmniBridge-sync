import { apiRequest } from './api.js';

export const notificationService = {
  async list() {
    const data = await apiRequest('/api/notifications');
    return data.notifications;
  },

  async markRead(notificationId) {
    const data = await apiRequest(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
      method: 'PATCH',
    });
    return data.notification;
  },

  async markAllRead() {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
  },
};
