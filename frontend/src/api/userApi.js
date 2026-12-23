import apiClient from './apiClient';

export const userApi = {
  getMe: async () => (await apiClient.get('/api/users/me')).data,
  updateMe: async (data) => (await apiClient.put('/api/users/me', data)).data,
  getAllUsers: async () => (await apiClient.get('/api/users')).data,
  getActiveClients: async () => (await apiClient.get('/api/clients/active')).data,
  getUserById: async (id) => (await apiClient.get(`/api/users/${id}`)).data,
  createUser: async (data) => (await apiClient.post('/api/users', data)).data,
  updateUser: async (id, data) => (await apiClient.put(`/api/users/${id}`, data)).data,
  deleteUser: async (id) => {
    await apiClient.delete(`/api/users/${id}`);
  },
};
