
import api from "./api.js";

// Get all products
export const getProducts = async ({ signal } = {}) => {
  const response = await api.get("/products/get", { signal });
  return response.data;
};

// Get product by ID
export const getProductById = async (id, { signal } = {}) => {
  const response = await api.get(
    `/products/getProductById/${encodeURIComponent(id)}`,
    { signal }
  );
  return response.data;
};

// Create product (Admin)
export const createProduct = async (data) => {
  const response = await api.post("/products/create", data);
  return response.data;
};

// Update product (Admin)
export const updateProduct = async (id, data) => {
  const response = await api.put(
    `/products/updateProduct/${encodeURIComponent(id)}`,
    data
  );
  return response.data;
};

// Delete product (Admin)
export const deleteProduct = async (id) => {
  const response = await api.delete(
    `/products/deleteProduct/${encodeURIComponent(id)}`
  );
  return response.data;
};
