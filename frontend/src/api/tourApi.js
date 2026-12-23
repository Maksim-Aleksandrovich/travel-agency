import apiClient from './apiClient';

export const tourApi = {
  getAllTours: async () => (await apiClient.get('/api/tours')).data,
  getActiveTours: async () => (await apiClient.get('/api/tours/active')).data,
  getTourById: async (id) => (await apiClient.get(`/api/tours/${id}`)).data,
  searchTours: async (destination) =>
    (await apiClient.get('/api/tours/search', { params: { destination } })).data,
  createTour: async (data) => (await apiClient.post('/api/tours', data)).data,
  updateTour: async (id, data) => (await apiClient.put(`/api/tours/${id}`, data)).data,
  setActive: async (id, isActive) =>
    (await apiClient.patch(`/api/tours/${id}/active`, null, { params: { isActive } })).data,
  deleteTour: async (id) => {
    await apiClient.delete(`/api/tours/${id}`);
  },
};
