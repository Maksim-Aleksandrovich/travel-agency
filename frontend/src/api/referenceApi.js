import apiClient from './apiClient';

export const referenceApi = {
  getMealTypes: async () => (await apiClient.get('/api/references/meals')).data,
  createMealType: async (data) => (await apiClient.post('/api/references/meals', data)).data,
  updateMealType: async (id, data) => (await apiClient.put(`/api/references/meals/${id}`, data)).data,
  deleteMealType: async (id, newMealTypeId) => {
    const params = newMealTypeId ? { newMealTypeId } : {};
    await apiClient.delete(`/api/references/meals/${id}`, { params });
  },

  getTransportTypes: async () => (await apiClient.get('/api/references/transport')).data,
  createTransportType: async (data) => (await apiClient.post('/api/references/transport', data)).data,
  updateTransportType: async (id, data) => (await apiClient.put(`/api/references/transport/${id}`, data)).data,
  deleteTransportType: async (id, newTransportTypeId) => {
    const params = newTransportTypeId ? { newTransportTypeId } : {};
    await apiClient.delete(`/api/references/transport/${id}`, { params });
  },

  getMyNotifications: async () => (await apiClient.get('/api/notifications/me')).data,
  getClientConversation: async (clientId) =>
    (await apiClient.get(`/api/notifications/conversation/${clientId}`)).data,
  getPeerConversation: async (peerUserId) =>
    (await apiClient.get(`/api/notifications/peer/${peerUserId}`)).data,
  sendNotificationMessage: async ({ userId, message, reservationId, tourId }) =>
    (
      await apiClient.post('/api/notifications', {
        userId: userId ?? null,
        message,
        reservationId: reservationId ?? null,
        tourId: tourId ?? null,
      })
    ).data,
  markNotificationRead: async (id) => (await apiClient.patch(`/api/notifications/${id}/read`)).data,
  markAllNotificationsRead: async () => {
    await apiClient.patch('/api/notifications/me/read-all');
  },
};
