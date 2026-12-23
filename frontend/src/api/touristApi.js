import apiClient from './apiClient';

export const touristApi = {
  getTourists: async (reservationId) =>
    (await apiClient.get(`/api/reservations/${reservationId}/tourists`)).data,
  addTourist: async (reservationId, data) =>
    (await apiClient.post(`/api/reservations/${reservationId}/tourists`, data)).data,
  updateTourist: async (reservationId, touristId, data) =>
    (await apiClient.put(`/api/reservations/${reservationId}/tourists/${touristId}`, data)).data,
  removeTourist: async (reservationId, touristId) => {
    await apiClient.delete(`/api/reservations/${reservationId}/tourists/${touristId}`);
  },
  getTouristsForTour: async (tourId) =>
    (await apiClient.get(`/api/reservations/tour/${tourId}/tourists`)).data,
};
