import api from "../../../services/api";

const buildParams = (params = {}) => {
    const cleaned = {};
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && String(value).trim() !== "") {
            cleaned[key] = typeof value === "string" ? value.trim() : value;
        }
    }
    return cleaned;
};

export const extractApiError = (error, fallback = "Something went wrong. Please try again.") => {
    const data = error?.response?.data;
    if (data?.errors && Array.isArray(data.errors) && data.errors.length > 0) {
        return data.errors.map((item) => item.message).join(" ");
    }
    if (data?.message) {
        return data.message;
    }
    return fallback;
};

export const getCinemas = async (params = {}) => {
    const response = await api.get("/api/cinemas", {
        params: buildParams(params)
    });
    return response.data;
};

export const getCinemaById = async (id) => {
    const response = await api.get(`/api/cinemas/${id}`);
    return response.data;
};

const TOKEN_KEY = "cinego_token";

const getAuthConfig = () => {
    if (api.defaults?.headers?.common?.Authorization) {
        return {};
    }
    try {
        const token = localStorage.getItem(TOKEN_KEY);
        return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
    } catch {
        return {};
    }
};

export const createCinema = async (payload) => {
    const response = await api.post("/api/cinemas", payload, getAuthConfig());
    return response.data;
};

export const updateCinema = async (id, payload) => {
    const response = await api.put(`/api/cinemas/${id}`, payload, getAuthConfig());
    return response.data;
};

export const deactivateCinema = async (id) => {
    const response = await api.delete(`/api/cinemas/${id}`, getAuthConfig());
    return response.data;
};

export const getHalls = async (params = {}) => {
    const response = await api.get("/api/halls", {
        params: buildParams(params)
    });
    return response.data;
};

export const getHallsByCinema = async (cinemaId, params = {}) => {
    const response = await api.get(`/api/halls/cinema/${cinemaId}`, {
        params: buildParams(params)
    });
    return response.data;
};

export const createHall = async (payload) => {
    const response = await api.post("/api/halls", payload, getAuthConfig());
    return response.data;
};

export const updateHall = async (id, payload) => {
    const response = await api.put(`/api/halls/${id}`, payload, getAuthConfig());
    return response.data;
};

export const deactivateHall = async (id) => {
    const response = await api.delete(`/api/halls/${id}`, getAuthConfig());
    return response.data;
};
