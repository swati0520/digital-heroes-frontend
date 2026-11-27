
import api from "./api.js";

// Create invoice (Admin)
export const createInvoice = async (data) => {
  const response = await api.post("/invoices/create", data);
  return response.data;
};

// Get all invoices (Admin)
export const getInvoices = async ({ signal } = {}) => {
  const response = await api.get("/invoices/get", { signal });
  return response.data;
};

// Get invoice by ID
export const getInvoiceById = async (id, { signal } = {}) => {
  const response = await api.get(
    `/invoices/getInvoiceById/${encodeURIComponent(id)}`,
    { signal }
  );
  return response.data;
};

export const downloadInvoicePdf = async (id, { signal } = {}) => {
  const response = await api.get(
    `/invoices/getInvoiceById/${encodeURIComponent(id)}/pdf`,
    { signal, responseType: 'blob', headers: { Accept: 'application/pdf' } }
  );
  return { blob: response.data, contentDisposition: response.headers['content-disposition'] };
};

// Update invoice (Admin)
export const updateInvoice = async (id, data) => {
  const response = await api.put(
    `/invoices/updateInvoice/${encodeURIComponent(id)}`,
    data
  );
  return response.data;
};
