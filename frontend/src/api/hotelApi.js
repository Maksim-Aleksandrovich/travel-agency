import apiClient from './apiClient';

export const hotelApi = {
  getAllHotels: async () => (await apiClient.get('/api/hotels')).data,
  getHotelById: async (id) => (await apiClient.get(`/api/hotels/${id}`)).data,
  createHotel: async (data) => (await apiClient.post('/api/hotels', data)).data,
  updateHotel: async (id, data) => (await apiClient.put(`/api/hotels/${id}`, data)).data,
  deleteHotel: async (id, newHotelId) => {
    const params = newHotelId ? { newHotelId } : {};
    await apiClient.delete(`/api/hotels/${id}`, { params });
  },
};
