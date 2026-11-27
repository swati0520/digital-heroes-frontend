
import api from "./api.js";

// Create notification (Admin)
export const createNotification = async (data) => {
  const response = await api.post("/notifications/create", data);
  return response.data;
};

// Get all notifications
export const getNotifications = async ({ signal } = {}) => {
  const response = await api.get("/notifications/get", { signal });
  return response.data;
};

// Mark notification as read
export const markAsRead = async (id) => {
  const response = await api.put(
    `/notifications/markAsRead/${encodeURIComponent(id)}`
  );
  return response.data;
};

// Delete notification
export const deleteNotification = async (id) => {
  const response = await api.delete(
    `/notifications/deleteNotification/${encodeURIComponent(id)}`
  );
  return response.data;
};
