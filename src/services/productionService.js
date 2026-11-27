

import api from "./api.js";

// Create production record (Admin)
export const createProduction = async (data) => {
  const response = await api.post("/production/create", data);
  return response.data;
};

// Get all production records
export const getProductions = async ({ signal } = {}) => {
  const response = await api.get("/production/get", { signal });
  return response.data;
};

// Get production by ID
export const getProductionById = async (id, { signal } = {}) => {
  const response = await api.get(`/production/getProductionById/${id}`, {
    signal,
  });
  return response.data;
};

// Update production record (Admin)
export const updateProduction = async (id, data) => {
  const response = await api.put(`/production/updateProduction/${id}`, data);
  return response.data;
};

export const uploadProductionFile = async (productionId, file) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await api.post(
    `/production/${encodeURIComponent(productionId)}/files`,
    formData
  );
  return response.data;
};

export const getProductionFiles = async (productionId, { signal } = {}) => {
  const response = await api.get(
    `/production/${encodeURIComponent(productionId)}/files`,
    { signal }
  );
  return response.data;
};

export const downloadProductionFile = async (productionId, fileId) => {
  const response = await api.get(
    `/production/${encodeURIComponent(productionId)}/files/${encodeURIComponent(fileId)}/download`,
    { responseType: 'blob', headers: { Accept: 'application/octet-stream' } }
  );
  return { blob: response.data, contentDisposition: response.headers['content-disposition'] };
};

export const deleteProductionFile = async (productionId, fileId) => {
  const response = await api.delete(
    `/production/${encodeURIComponent(productionId)}/files/${encodeURIComponent(fileId)}`
  );
  return response.data;
};
