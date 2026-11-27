import api from "./api.js";

// Create design
export const createDesign = async (data) => {
  const response = await api.post("/designs/create", data);
  return response.data;
};

// Get all designs
export const getDesigns = async ({ signal } = {}) => {
  const response = await api.get("/designs/get", { signal });
  return response.data;
};

// Get design by ID
export const getDesignById = async (id, { signal } = {}) => {
  const response = await api.get(
    `/designs/getDesingById/${encodeURIComponent(id)}`,
    { signal }
  );
  return response.data;
};

// Update design
export const updateDesign = async (id, data) => {
  const response = await api.put(
    `/designs/updateDesign/${encodeURIComponent(id)}`,
    data
  );
  return response.data;
};

// Delete design
export const deleteDesign = async (id) => {
  const response = await api.delete(
    `/designs/deleteDesgin/${encodeURIComponent(id)}`
  );
  return response.data;
};

export const exportDesignPdf = async (id) => {
  const response = await api.post(
    `/designs/${encodeURIComponent(id)}/export/pdf`,
    null,
    { responseType: 'blob', headers: { Accept: 'application/pdf' } }
  );
  return {
    blob: response.data,
    contentDisposition: response.headers['content-disposition'],
  };
};

export const exportDesignPng = async (id) => {
  const response = await api.post(
    `/designs/${encodeURIComponent(id)}/export/png`,
    null,
    { responseType: 'blob', headers: { Accept: 'image/png' } }
  );
  return {
    blob: response.data,
    contentDisposition: response.headers['content-disposition'],
  };
};
