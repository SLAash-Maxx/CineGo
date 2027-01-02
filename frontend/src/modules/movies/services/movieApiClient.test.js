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

describe("Movie API Client - Edge Cases & Error Handling", () => {
    it("falls through whitespace or non-string tokens and ignores invalid storage objects", () => {
        assert.deepEqual(
            getAuthHeaders(
                createMemoryStorage({
                    token: "   ",
                    cinego_token: 12345,
                    authToken: "valid-fallback-jwt"
                })
            ),
            { Authorization: "Bearer valid-fallback-jwt" }
        );

        assert.deepEqual(getAuthHeaders({}), {});
        assert.deepEqual(getAuthHeaders({ getItem: "not-a-function" }), {});
    });

    it("ignores non-string filter values and handles default empty arguments", () => {
        assert.deepEqual(buildMovieQueryParams(), {});
        assert.deepEqual(
            buildMovieQueryParams({
                includeInactive: false,
                search: 123,
                genre: null,
                status: ["now_showing"]
            }),
            {}
        );
    });

    it("getMovies omits signal when not provided and returns empty array for non-array payloads", async () => {
        let capturedConfig = null;
        const mockClient = {
            get: async (_url, config) => {
                capturedConfig = config;
                return { data: { success: true, data: { invalid: true } } };
            }
        };

        const service = createMovieService(mockClient, { storage: null });
        const result = await service.getMovies({ includeInactive: true });

        assert.deepEqual(result, []);
        assert.deepEqual(capturedConfig.params, { includeInactive: "true" });
        assert.equal("signal" in capturedConfig, false);
    });

    it("getMovieById passes undefined config without signal and returns null when data is absent", async () => {
        let captured = null;
        const mockClient = {
            get: async (url, config) => {
                captured = { url, config };
                return { data: { success: true } };
            }
        };

        const service = createMovieService(mockClient, { storage: null });
        const movie = await service.getMovieById("675f10000000000000000101");

        assert.equal(captured.url, "/api/movies/675f10000000000000000101");
        assert.equal(captured.config, undefined);
        assert.equal(movie, null);
    });

    it("createMovie and updateMovie encode IDs, send empty headers without token, and handle null data", async () => {
        let postCaptured = null;
        let putCaptured = null;
        const mockClient = {
            post: async (url, body, config) => {
                postCaptured = { url, body, config };
                return { data: {} };
            },
            put: async (url, body, config) => {
                putCaptured = { url, body, config };
                return { data: {} };
            }
        };

        const service = createMovieService(mockClient, { storage: createMemoryStorage({}) });
        const created = await service.createMovie({ title: "Test" });
        const updated = await service.updateMovie(" movie/42 ", { status: "now_showing" });

        assert.equal(created, null);
        assert.equal(updated, null);
        assert.deepEqual(postCaptured.config.headers, {});
        assert.equal(putCaptured.url, "/api/movies/movie%2F42");
        assert.deepEqual(putCaptured.config.headers, {});
    });

    it("deactivateMovie preserves server message, encodes ID, and handles missing movie data", async () => {
        let captured = null;
        const mockClient = {
            delete: async (url, config) => {
                captured = { url, config };
                return {
                    data: {
                        success: true,
                        message: "Movie archived by admin"
                    }
                };
            }
        };

        const service = createMovieService(mockClient, {
            storage: createMemoryStorage({ authToken: "admin-jwt" })
        });
        const result = await service.deactivateMovie(" id/with space ");

        assert.equal(captured.url, "/api/movies/id%2Fwith%20space");
        assert.equal(result.movie, null);
        assert.equal(result.message, "Movie archived by admin");
    });

    it("propagates validation and cancellation errors from read and write endpoints", async () => {
        const cancelError = Object.assign(new Error("Canceled"), { code: "ERR_CANCELED" });
        const validationError = Object.assign(new Error("Bad Request"), {
            response: { status: 400, data: { message: "Invalid poster URL" } }
        });

        const mockClient = {
            get: async () => {
                throw cancelError;
            },
            post: async () => {
                throw validationError;
            }
        };

        const service = createMovieService(mockClient, { storage: null });

        await assert.rejects(
            () => service.getMovies({ status: "now_showing" }),
            (err) => err === cancelError && err.code === "ERR_CANCELED"
        );
        await assert.rejects(
            () => service.createMovie({ title: "" }),
            (err) => err === validationError && err.response.status === 400
        );
    });
});