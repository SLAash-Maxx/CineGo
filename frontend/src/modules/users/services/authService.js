import api from "../../../services/api";

export const registerUser = (data) => api.post("/api/auth/register", data);