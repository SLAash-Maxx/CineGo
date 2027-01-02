export function cleanParams(params = {}) {
    return Object.fromEntries(
        Object.entries(params)
            .map(([key, value]) => [key, typeof value === "string" ? value.trim() : value])
            .filter(([, value]) => value !== "" && value !== null && value !== undefined)
    );
}

export function createShowtimeApiClient(httpClient) {
    if (!httpClient) {
        throw new Error("An HTTP client instance is required to create the showtime API client.");
    }

    return {
        async fetchShowtimes(params = {}, options = {}) {
            const config = { params: cleanParams(params) };
            if (options.signal) config.signal = options.signal;
            const response = await httpClient.get("/api/showtimes", config);
            return response.data?.data || [];
        },

        async fetchShowtimeStats(options = {}) {
            const config = options.signal ? { signal: options.signal } : undefined;
            const response = await httpClient.get("/api/showtimes/stats", config);
            return response.data?.data || null;
        },

        async createShowtime(payload) {
            const response = await httpClient.post("/api/showtimes", payload);
            return response.data?.data;
        },

        async bulkCreateShowtimes(payload) {
            const response = await httpClient.post("/api/showtimes/bulk", payload);
            return response.data;
        },

        async updateShowtime(id, payload) {
            const response = await httpClient.put(`/api/showtimes/${encodeURIComponent(id)}`, payload);
            return response.data?.data;
        },

        async completeShowtime(id) {
            const response = await httpClient.patch(`/api/showtimes/${encodeURIComponent(id)}/complete`);
            return response.data?.data;
        },

        async syncCompletedShowtimes() {
            const response = await httpClient.post("/api/showtimes/sync-completed");
            return response.data;
        },

        async cancelShowtime(id) {
            const response = await httpClient.delete(`/api/showtimes/${encodeURIComponent(id)}`);
            return response.data?.data;
        },

        async fetchMovies(options = {}) {
            const config = options.signal ? { signal: options.signal } : undefined;
            const response = await httpClient.get("/api/movies", config);
            return response.data?.data || [];
        },

        async fetchHalls(options = {}) {
            const config = options.signal ? { signal: options.signal } : undefined;
            const response = await httpClient.get("/api/halls", config);
            return response.data?.data || [];
        }
    };
}
