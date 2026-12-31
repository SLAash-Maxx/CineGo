export const TOKEN_KEY = "cinego_token";

export const buildParams = (params = {}) => {
    const cleaned = {};
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && String(value).trim() !== "") {
            cleaned[key] = typeof value === "string" ? value.trim() : value;
        }
    }
    return cleaned;
};

export const extractApiError = (
    error,
    fallback = "Something went wrong. Please try again."
) => {
    const data = error?.response?.data;
    if (data?.errors && Array.isArray(data.errors) && data.errors.length > 0) {
        return data.errors.map((item) => item.message).join(" ");
    }
    if (data?.message) {
        return data.message;
    }
    return fallback;
};

export const getAuthConfig = (httpClient, storage = null) => {
    if (httpClient?.defaults?.headers?.common?.Authorization) {
        return {};
    }
    try {
        const resolvedStorage =
            storage || (typeof localStorage !== "undefined" ? localStorage : null);
        const token = resolvedStorage?.getItem(TOKEN_KEY);
        return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
    } catch {
        return {};
    }
};

export const createCinemaApiClient = (httpClient, storage = null) => {
    if (!httpClient) {
        throw new Error("An HTTP client instance is required.");
    }

    const auth = () => getAuthConfig(httpClient, storage);

    return {
        getCinemas: async (params = {}) => {
            const response = await httpClient.get("/api/cinemas", {
                params: buildParams(params)
            });
            return response.data;
        },
        getCinemaById: async (id) => {
            const response = await httpClient.get(`/api/cinemas/${id}`);
            return response.data;
        },
        createCinema: async (payload) => {
            const response = await httpClient.post("/api/cinemas", payload, auth());
            return response.data;
        },
        updateCinema: async (id, payload) => {
            const response = await httpClient.put(`/api/cinemas/${id}`, payload, auth());
            return response.data;
        },
        deactivateCinema: async (id) => {
            const response = await httpClient.delete(`/api/cinemas/${id}`, auth());
            return response.data;
        },
        getHalls: async (params = {}) => {
            const response = await httpClient.get("/api/halls", {
                params: buildParams(params)
            });
            return response.data;
        },
        getHallsByCinema: async (cinemaId, params = {}) => {
            const response = await httpClient.get(`/api/halls/cinema/${cinemaId}`, {
                params: buildParams(params)
            });
            return response.data;
        },
        createHall: async (payload) => {
            const response = await httpClient.post("/api/halls", payload, auth());
            return response.data;
        },
        updateHall: async (id, payload) => {
            const response = await httpClient.put(`/api/halls/${id}`, payload, auth());
            return response.data;
        },
        deactivateHall: async (id) => {
            const response = await httpClient.delete(`/api/halls/${id}`, auth());
            return response.data;
        }
    };
};
