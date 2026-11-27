
import api from "./api.js";

// Get published website content (Public)
export const fetchSiteContent = async ({ signal } = {}) => {
  const response = await api.get("/site-content/get", { signal });
  return response.data?.data?.content || {};
};

// Update website content (Admin)
export const updateSiteContent = async (data) => {
  const response = await api.put("/site-content/update", data);
  return response.data;
};

// Publish website content (Admin)
export const publishSiteContent = async (data = {}) => {
  const response = await api.put("/site-content/publish", data);
  return response.data;
};

// Get nested content using a path
export const getContentText = (content, path) => {
  return path.split(".").reduce((value, key) => value?.[key], content) || "";
};
