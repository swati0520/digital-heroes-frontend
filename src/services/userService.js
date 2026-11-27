
import api from "./api.js";

// Get all users
export const getUsers = async ({ signal } = {}) => {
  const response = await api.get("/users/get", { signal });
  return response.data;
};

// Get user by ID
export const getUserById = async (id, { signal } = {}) => {
  const response = await api.get(
    `/users/getUserById/${encodeURIComponent(id)}`,
    { signal }
  );
  return response.data;
};

// Update user
export const updateUser = async (id, data) => {
  const response = await api.put(
    `/users/updateUser/${encodeURIComponent(id)}`,
    data
  );
  return response.data;
};

// Delete user
export const deleteUser = async (id) => {
  const response = await api.delete(
    `/users/deleteUser/${encodeURIComponent(id)}`
  );
  return response.data;
};
