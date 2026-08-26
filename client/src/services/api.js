import axios from 'axios';
import useAuthStore from '@/store/authStore';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api',
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRedirecting = false;

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (status === 401 && typeof window !== 'undefined' && !isRedirecting) {
      const onAuthPage = ['/login', '/register'].some((p) => window.location.pathname.startsWith(p));
      if (!onAuthPage) {
        isRedirecting = true;
        useAuthStore.getState().logout();
        window.location.href = '/login';
        return new Promise(() => {});
      }
    }
    return Promise.reject(error);
  }
);

export const getErrorMessage = (error, fallback = 'Something went wrong') =>
  error?.response?.data?.error?.message || error?.message || fallback;

export const apiSuccess = (response) => ({
  success: true,
  data: response.data?.data ?? null,
});

export const apiFailure = (error, fallback) => ({
  success: false,
  message: getErrorMessage(error, fallback),
});

export default api;
