
import api from "./api.js";

export const register = async (credentials) =>
  (await api.post("/auth/register", credentials)).data;

export const login = async (credentials) =>
  (await api.post("/auth/login", credentials)).data;

export const logout = async (config = {}) =>
  (await api.post("/auth/logout", null, config)).data;

export const getProfile = async (config = {}) =>
  (await api.get("/auth/profile", { timeout: 10000, ...config })).data;

export const updateProfile = async (data) =>
  (await api.put("/auth/profile", data)).data;
