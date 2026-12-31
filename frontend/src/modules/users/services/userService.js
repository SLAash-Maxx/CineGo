import api from "../../../services/api";

// Admin only: the backend checks the token and role on every call
export const listUsers = (params) => api.get("/api/users", { params });

export const createUser = (data) => api.post("/api/users", data);
export const updateUser = (id, data) => api.put(`/api/users/${id}`, data);
export const deactivateUser = (id) => api.delete(`/api/users/${id}`);