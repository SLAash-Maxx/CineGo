const AUTH_TOKEN_KEYS = ["token", "cinego_token", "authToken"];

const resolveStorage = (storage) => {
    if (storage !== undefined) {
        return storage;
    }
    return typeof globalThis.localStorage !== "undefined" ? globalThis.localStorage : null;
};

export const getAuthHeaders = (storage) => {
    const store = resolveStorage(storage);
    if (!store || typeof store.getItem !== "function") {
        return {};
    }

    for (const key of AUTH_TOKEN_KEYS) {
        const token = store.getItem(key);
        if (typeof token === "string" && token.trim()) {
            return { Authorization: `Bearer ${token.trim()}` };
        }
    }

    return {};
};

export const buildMovieQueryParams = (filters = {}) => {
    const params = {};

    if (filters.includeInactive) {
        params.includeInactive = "true";
    }

    if (typeof filters.search === "string" && filters.search.trim()) {
        params.search = filters.search.trim();
    }

    if (typeof filters.genre === "string" && filters.genre.trim()) {
        params.genre = filters.genre.trim();
    }

    if (typeof filters.status === "string" && filters.status.trim()) {
        params.status = filters.status.trim();
    }

    return params;
};

const encodeMovieId = (id) => encodeURIComponent(String(id ?? "").trim());

export const createMovieService = (httpClient, { storage } = {}) => {
    if (!httpClient) {
        throw new Error("An HTTP client instance is required to create movieService");
    }

    const getMovies = async (filters = {}, options = {}) => {
        const config = {
            params: buildMovieQueryParams(filters)
        };
        if (options.signal) {
            config.signal = options.signal;
        }

        const response = await httpClient.get("/api/movies", config);
        return Array.isArray(response?.data?.data) ? response.data.data : [];
    };

    const getMovieById = async (id, options = {}) => {
        const config = options.signal ? { signal: options.signal } : undefined;
        const response = await httpClient.get(`/api/movies/${encodeMovieId(id)}`, config);
        return response?.data?.data || null;
    };

    const createMovie = async (movieData) => {
        const response = await httpClient.post("/api/movies", movieData, {
            headers: getAuthHeaders(storage)
        });
        return response?.data?.data || null;
    };

    const updateMovie = async (id, movieData) => {
        const response = await httpClient.put(`/api/movies/${encodeMovieId(id)}`, movieData, {
            headers: getAuthHeaders(storage)
        });
        return response?.data?.data || null;
    };

    const deactivateMovie = async (id) => {
        const response = await httpClient.delete(`/api/movies/${encodeMovieId(id)}`, {
            headers: getAuthHeaders(storage)
        });
        return {
            movie: response?.data?.data || null,
            message: response?.data?.message || "Movie deactivated successfully"
        };
    };

    return {
        getMovies,
        getMovieById,
        createMovie,
        updateMovie,
        deactivateMovie
    };
};