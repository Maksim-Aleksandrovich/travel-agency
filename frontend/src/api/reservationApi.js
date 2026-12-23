import apiClient from './apiClient';

export const reservationApi = {
  getAllReservations: async () => (await apiClient.get('/api/reservations')).data,
  getReservationById: async (id) => (await apiClient.get(`/api/reservations/${id}`)).data,
  getClientReservations: async (clientId) =>
    (await apiClient.get(`/api/reservations/client/${clientId}`)).data,
  createReservation: async (data) => (await apiClient.post('/api/reservations', data)).data,
  updateStatus: async (id, status, reason = '') =>
    (await apiClient.patch(`/api/reservations/${id}/status`, null, {
      params: reason?.trim() ? { status, reason: reason.trim() } : { status },
    })).data,
  cancelReservation: async (id, reason = '') =>
    (await apiClient.patch(`/api/reservations/${id}/cancel`, null, {
      params: reason?.trim() ? { reason: reason.trim() } : {},
    })).data,
  deleteReservation: async (id) => {
    await apiClient.delete(`/api/reservations/${id}`);
  },
  getDocuments: async (reservationId) =>
    (await apiClient.get(`/api/reservations/${reservationId}/documents`)).data,
  addDocument: async (reservationId, doc) =>
    (await apiClient.post(`/api/reservations/${reservationId}/documents`, doc)).data,
  generateContract: async (reservationId) =>
    (await apiClient.post(`/api/reservations/${reservationId}/contract`)).data,
};
