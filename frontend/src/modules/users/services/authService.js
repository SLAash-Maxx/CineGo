import api from "../../../services/api";

export const registerUser = (data) => api.post("/api/auth/register", data);
export const loginUser = (data) => api.post("/api/auth/login", data);
export const fetchMe = () => api.get("/api/users/me");
export const updateProfile = (data) => api.put("/api/users/me", data);