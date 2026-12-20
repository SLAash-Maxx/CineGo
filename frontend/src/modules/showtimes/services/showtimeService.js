import api from "../../../services/api";

export async function fetchShowtimes(params = {}) {
    const response = await api.get("/api/showtimes", { params });
    return response.data.data || [];
}

export async function createShowtime(payload) {
    const response = await api.post("/api/showtimes", payload);
    return response.data.data;
}

export async function updateShowtime(id, payload) {
    const response = await api.put(`/api/showtimes/${id}`, payload);
    return response.data.data;
}

export async function cancelShowtime(id) {
    const response = await api.delete(`/api/showtimes/${id}`);
    return response.data.data;
}

export async function fetchMovies() {
    const response = await api.get("/api/movies");
    return response.data.data || [];
}

export async function fetchHalls() {
    const response = await api.get("/api/halls");
    return response.data.data || [];
}
