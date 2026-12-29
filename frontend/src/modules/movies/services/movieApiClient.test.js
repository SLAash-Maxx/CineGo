import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    buildMovieQueryParams,
    createMovieService,
    getAuthHeaders
} from "./movieApiClient.js";

const createMemoryStorage = (entries = {}) => ({
    getItem: (key) => (Object.prototype.hasOwnProperty.call(entries, key) ? entries[key] : null)
});

describe("Movie API Client - Auth & Query Helpers", () => {
    it("resolves auth header following token key priority", () => {
        assert.deepEqual(
            getAuthHeaders(createMemoryStorage({ token: "primary-jwt", authToken: "fallback" })),
            { Authorization: "Bearer primary-jwt" }
        );
        assert.deepEqual(
            getAuthHeaders(createMemoryStorage({ cinego_token: "cinego-jwt" })),
            { Authorization: "Bearer cinego-jwt" }
        );
        assert.deepEqual(
            getAuthHeaders(createMemoryStorage({ authToken: "  legacy-jwt  " })),
            { Authorization: "Bearer legacy-jwt" }
        );
    });

    it("returns empty headers when storage is unavailable or empty", () => {
        assert.deepEqual(getAuthHeaders(null), {});
        assert.deepEqual(getAuthHeaders(createMemoryStorage({})), {});
        assert.deepEqual(getAuthHeaders(createMemoryStorage({ token: "   " })), {});
    });

    it("builds trimmed query params and omits blank filters", () => {
        assert.deepEqual(
            buildMovieQueryParams({
                includeInactive: true,
                search: "  Colombo  ",
                genre: " Thriller ",
                status: "now_showing"
            }),
            {
                includeInactive: "true",
                search: "Colombo",
                genre: "Thriller",
                status: "now_showing"
            }
        );

        assert.deepEqual(
            buildMovieQueryParams({
                includeInactive: false,
                search: "   ",
                genre: "",
                status: ""
            }),
            {}
        );
    });

    it("throws when created without an HTTP client", () => {
        assert.throws(() => createMovieService(null), /HTTP client instance is required/);
    });
});

describe("Movie API Client - CRUD Operations", () => {
    it("getMovies sends GET request with query params and forwards cancellation signal", async () => {
        let captured = null;
        const controller = new AbortController();
        const mockClient = {
            get: async (url, config) => {
                captured = { url, config };
                return { data: { success: true, data: [{ _id: "m1", title: "Colombo Nights" }] } };
            }
        };

        const service = createMovieService(mockClient, { storage: null });
        const result = await service.getMovies(
            { search: " Colombo ", status: "now_showing" },
            { signal: controller.signal }
        );

        assert.equal(captured.url, "/api/movies");
        assert.deepEqual(captured.config.params, {
            search: "Colombo",
            status: "now_showing"
        });
        assert.equal(captured.config.signal, controller.signal);
        assert.equal(result.length, 1);
        assert.equal(result[0].title, "Colombo Nights");
    });

    it("getMovies falls back to an empty array when response data is missing", async () => {
        const mockClient = {
            get: async () => ({ data: {} })
        };

        const service = createMovieService(mockClient, { storage: null });
        const result = await service.getMovies();

        assert.deepEqual(result, []);
    });

    it("getMovieById encodes movie ID and forwards AbortSignal", async () => {
        let captured = null;
        const controller = new AbortController();
        const mockClient = {
            get: async (url, config) => {
                captured = { url, config };
                return { data: { success: true, data: { _id: "675f101", title: "Kandy Horizon" } } };
            }
        };

        const service = createMovieService(mockClient, { storage: null });
        const movie = await service.getMovieById(" 675f/101 ", { signal: controller.signal });

        assert.equal(captured.url, "/api/movies/675f%2F101");
        assert.equal(captured.config.signal, controller.signal);
        assert.equal(movie.title, "Kandy Horizon");
    });

    it("createMovie sends POST payload with Bearer token header", async () => {
        let captured = null;
        const payload = { title: "New Film", duration: 120 };
        const mockClient = {
            post: async (url, body, config) => {
                captured = { url, body, config };
                return { data: { success: true, data: { _id: "m2", ...body } } };
            }
        };

        const service = createMovieService(mockClient, {
            storage: createMemoryStorage({ token: "admin-secret-token" })
        });
        const created = await service.createMovie(payload);

        assert.equal(captured.url, "/api/movies");
        assert.deepEqual(captured.body, payload);
        assert.deepEqual(captured.config.headers, {
            Authorization: "Bearer admin-secret-token"
        });
        assert.equal(created._id, "m2");
    });

    it("updateMovie sends PUT request with encoded ID, payload, and auth header", async () => {
        let captured = null;
        const mockClient = {
            put: async (url, body, config) => {
                captured = { url, body, config };
                return { data: { success: true, data: { _id: "m1", duration: 135 } } };
            }
        };

        const service = createMovieService(mockClient, {
            storage: createMemoryStorage({ cinego_token: "admin-jwt" })
        });
        const updated = await service.updateMovie("m1", { duration: 135 });

        assert.equal(captured.url, "/api/movies/m1");
        assert.deepEqual(captured.body, { duration: 135 });
        assert.deepEqual(captured.config.headers, {
            Authorization: "Bearer admin-jwt"
        });
        assert.equal(updated.duration, 135);
    });

    it("deactivateMovie sends DELETE request and returns movie with message fallback", async () => {
        let captured = null;
        const mockClient = {
            delete: async (url, config) => {
                captured = { url, config };
                return { data: { success: true, data: { _id: "m1", status: "inactive" } } };
            }
        };

        const service = createMovieService(mockClient, {
            storage: createMemoryStorage({ token: "admin-jwt" })
        });
        const result = await service.deactivateMovie("m1");

        assert.equal(captured.url, "/api/movies/m1");
        assert.deepEqual(captured.config.headers, {
            Authorization: "Bearer admin-jwt"
        });
        assert.equal(result.movie.status, "inactive");
        assert.equal(result.message, "Movie deactivated successfully");
    });

    it("propagates backend errors to callers", async () => {
        const apiError = Object.assign(new Error("Forbidden"), {
            response: { status: 403, data: { message: "Admin access required" } }
        });
        const mockClient = {
            delete: async () => {
                throw apiError;
            }
        };

        const service = createMovieService(mockClient, { storage: null });

        await assert.rejects(
            () => service.deactivateMovie("m1"),
            (err) => err === apiError && err.response.status === 403
        );
    });
});