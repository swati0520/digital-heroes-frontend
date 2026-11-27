

import api from "./api.js";

// Create proof (Admin)
export const createProof = async (data) => {
  const response = await api.post("/proofs/create", data);
  return response.data;
};

// Get all proofs
export const getProofs = async ({ signal } = {}) => {
  const response = await api.get("/proofs/get", { signal });
  return response.data;
};

// Get proof by ID
export const getProofById = async (id, { signal } = {}) => {
  const response = await api.get(`/proofs/getProofById/${id}`, {
    signal,
  });
  return response.data;
};

export const downloadProofFile = async (id, { signal } = {}) => {
  const response = await api.get(`/proofs/${encodeURIComponent(id)}/file`, {
    signal,
    responseType: 'blob',
    headers: { Accept: 'application/octet-stream' },
  });
  return { blob: response.data, contentDisposition: response.headers['content-disposition'] };
};

// Update proof
export const updateProof = async (id, data) => {
  const response = await api.put(`/proofs/updateProof/${id}`, data);
  return response.data;
};

// Delete proof (Admin)
export const deleteProof = async (id) => {
  const response = await api.delete(`/proofs/deleteProof/${id}`);
  return response.data;
};
