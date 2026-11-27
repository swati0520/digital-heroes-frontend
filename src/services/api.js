import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'digital-heroes-token';
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/$/, '');

const api = axios.create({ baseURL: API_BASE_URL || undefined });

api.interceptors.request.use((config) => {
  const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;
