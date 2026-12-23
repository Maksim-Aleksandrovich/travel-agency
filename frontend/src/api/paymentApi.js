import apiClient from './apiClient';

export const paymentApi = {
  processPayment: async (data) => (await apiClient.post('/api/payments', data)).data,
  clientPay: async (reservationId) => (await apiClient.post(`/api/payments/client-pay/${reservationId}`)).data,
  getPaymentById: async (id) => (await apiClient.get(`/api/payments/${id}`)).data,
  getAllPayments: async () => (await apiClient.get('/api/payments')).data,
  getPaymentsByReservation: async (reservationId) =>
    (await apiClient.get(`/api/payments/reservation/${reservationId}`)).data,
};
