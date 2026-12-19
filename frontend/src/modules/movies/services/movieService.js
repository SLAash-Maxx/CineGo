import api from "../../../services/api";

const getAuthHeaders = () => {
    const token =
        localStorage.getItem("token") ||
        localStorage.getItem("cinego_token") ||
        localStorage.getItem("authToken");

    return token ? { Authorization: `Bearer ${token}` } : {};
};

export const getMovies = async (filters = {}) => {
    const params = {};

    if (filters.includeInactive) {
        params.includeInactive = "true";
    }

    if (filters.search && filters.search.trim()) {
        params.search = filters.search.trim();
    }

    if (filters.genre && filters.genre.trim()) {
        params.genre = filters.genre.trim();
    }

    if (filters.status && filters.status.trim()) {
        params.status = filters.status.trim();
    }

    const response = await api.get("/api/movies", { params });
    return response.data?.data || [];
};

export const getMovieById = async (id) => {
    const response = await api.get(`/api/movies/${id}`);
    return response.data?.data || null;
};

export const createMovie = async (movieData) => {
    const response = await api.post("/api/movies", movieData, {
        headers: getAuthHeaders()
    });
    return response.data?.data || null;
};