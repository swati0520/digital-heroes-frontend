// Order endpoints are not defined in the current frontend/backend contract yet.

import api from "./api.js";

// Create order
export const createOrder = async (data) => {
  const response = await api.post("/orders/create", data);
  return response.data;
};

// Get all orders
export const getOrders = async ({ signal } = {}) => {
  const response = await api.get("/orders/get", { signal });
  return response.data;
};

// Get order by ID
export const getOrderById = async (id, { signal } = {}) => {
  const response = await api.get(
    `/orders/getOrderById/${encodeURIComponent(id)}`,
    { signal }
  );
  return response.data;
};

// Update order
export const updateOrder = async (id, data) => {
  const response = await api.put(
    `/orders/updateOrder/${encodeURIComponent(id)}`,
    data
  );
  return response.data;
};

// Admin-only status/stage update endpoint.
export const updateAdminOrder = async (id, data) => {
  const response = await api.put(
    `/orders/admin/${encodeURIComponent(id)}`,
    data
  );
  return response.data;
};

// Delete order
export const deleteOrder = async (id) => {
  const response = await api.delete(
    `/orders/deleteOrder/${encodeURIComponent(id)}`
  );
  return response.data;
};
