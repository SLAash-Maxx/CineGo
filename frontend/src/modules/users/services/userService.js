import api from "../../../services/api";

// Admin only: the backend checks the token and role on every call
export const listUsers = (params) => api.get("/api/users", { params });
