import api from "../../../services/api";

function cleanParams(params = {}) {
    return Object.fromEntries(
        Object.entries(params).filter(([, value]) => value !== "" && value !== null && value !== undefined)
    );
}

export async function fetchShowtimes(params = {}) {
    const response = await api.get("/api/showtimes", { params: cleanParams(params) });
    return response.data.data || [];
}

export async function fetchShowtimeStats() {
    const response = await api.get("/api/showtimes/stats");
    return response.data.data || null;
}

export async function createShowtime(payload) {
    const response = await api.post("/api/showtimes", payload);
    return response.data.data;
}

export async function bulkCreateShowtimes(payload) {
    const response = await api.post("/api/showtimes/bulk", payload);
    return response.data;
}

export async function updateShowtime(id, payload) {
    const response = await api.put(`/api/showtimes/${id}`, payload);
    return response.data.data;
}

export async function completeShowtime(id) {
    const response = await api.patch(`/api/showtimes/${id}/complete`);
    return response.data.data;
}

export async function syncCompletedShowtimes() {
    const response = await api.post("/api/showtimes/sync-completed");
    return response.data;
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
