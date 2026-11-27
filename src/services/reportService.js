
import api from "./api.js";

// Get dashboard summary (Admin)
export const getDashboardSummary = async ({ signal } = {}) => {
  const response = await api.get("/reports/dashboard", { signal });
  return response.data;
};

// Get orders report (Admin)
export const getOrdersReport = async ({ signal } = {}) => {
  const response = await api.get("/reports/orders", { signal });
  return response.data;
};
