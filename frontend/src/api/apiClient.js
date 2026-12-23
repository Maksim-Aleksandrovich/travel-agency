import axios from 'axios';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (status === 401) {
      const path = window.location.pathname;
      localStorage.clear();
      if (path !== '/' && path !== '/login' && path !== '/register') {
        window.location.href = '/login';
      }
    }
    const data = error.response?.data;
    const message =
      data?.message ||
      data?.error ||
      (status === 403
        ? 'Недостаточно прав для выполнения операции'
        : 'Ошибка соединения с сервером');
    return Promise.reject({ ...error, message, status, data });
  }
);

export default apiClient;
