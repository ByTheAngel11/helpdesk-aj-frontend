
import { apiRequest } from './api-client.js';

export const getNotifications = () =>
  apiRequest('/api/notifications');

export const markNotificationAsRead = (notificationId) =>
  apiRequest(
    `/api/notifications/${encodeURIComponent(notificationId)}/read`,
    {
      method: 'PATCH'
    }
  );
