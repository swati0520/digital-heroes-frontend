
import api from "./api.js";

// Create payment
export const createPayment = async (data) => {
  const response = await api.post("/payments/create", data);
  return response.data;
};

// Get all payments
export const getPayments = async ({ signal } = {}) => {
  const response = await api.get("/payments/get", { signal });
  return response.data;
};

// Get payment by ID
export const getPaymentById = async (id, { signal } = {}) => {
  const response = await api.get(
    `/payments/getPaymentById/${encodeURIComponent(id)}`,
    { signal }
  );
  return response.data;
};

// Simulate mock payment
export const simulateMockPayment = async (id, status) => {
  const response = await api.post(
    `/payments/mock/${encodeURIComponent(id)}`,
    { status }
  );
  return response.data;
};

// Update payment (Admin)
export const updatePayment = async (id, data) => {
  const response = await api.put(
    `/payments/updatePayment/${encodeURIComponent(id)}`,
    data
  );
  return response.data;
};
