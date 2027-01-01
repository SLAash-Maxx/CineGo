import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    TOKEN_KEY,
    buildParams,
    createCinemaApiClient,
    extractApiError,
    getAuthConfig
} from "../../src/modules/cinemas/services/cinemaApiClient.js";

describe("Cinema & Hall Frontend API Client", () => {
    describe("buildParams", () => {
        it("trims string params and omits null, undefined, and blank values", () => {
            const result = buildParams({
                search: "  Colombo  ",
                location: "   ",
                status: "active",
                empty: null,
                missing: undefined
            });

            assert.deepEqual(result, {
                search: "Colombo",
                status: "active"
            });
        });
    });

    describe("extractApiError", () => {
        it("joins field validation errors, falls back to message, then default fallback", () => {
            assert.equal(
                extractApiError({
                    response: {
                        data: {
                            message: "Validation failed",
                            errors: [
                                { field: "name", message: "Name is required." },
                                { field: "location", message: "Location is required." }
                            ]
                        }
                    }
                }),
                "Name is required. Location is required."
            );

            assert.equal(
                extractApiError({ response: { data: { message: "Cinema not found" } } }),
                "Cinema not found"
            );

            assert.equal(
                extractApiError(new Error("Network error"), "Custom fallback"),
                "Custom fallback"
            );
        });
    });

    describe("getAuthConfig", () => {
        it("reads cinego_token from storage when default Authorization header is absent", () => {
            const mockStorage = {
                getItem: (key) => (key === TOKEN_KEY ? "jwt-token-123" : null)
            };

            assert.deepEqual(getAuthConfig({}, mockStorage), {
                headers: { Authorization: "Bearer jwt-token-123" }
            });
        });

        it("returns empty config if default Authorization header is already set or storage throws", () => {
            const clientWithAuth = {
                defaults: { headers: { common: { Authorization: "Bearer existing" } } }
            };
            assert.deepEqual(getAuthConfig(clientWithAuth), {});

            const brokenStorage = {
                getItem: () => {
                    throw new Error("Storage disabled");
                }
            };
            assert.deepEqual(getAuthConfig({}, brokenStorage), {});
        });
    });

    describe("createCinemaApiClient CRUD calls", () => {
        it("throws when instantiated without an HTTP client", () => {
            assert.throws(() => createCinemaApiClient(null), /HTTP client/);
        });

        it("calls expected /api/cinemas and /api/halls endpoints with auth headers on writes", async () => {
            const calls = [];
            const mockHttp = {
                get: async (url, config) => {
                    calls.push({ method: "GET", url, config });
                    return { data: { success: true, data: [] } };
                },
                post: async (url, body, config) => {
                    calls.push({ method: "POST", url, body, config });
                    return { data: { success: true, data: body } };
                },
                put: async (url, body, config) => {
                    calls.push({ method: "PUT", url, body, config });
                    return { data: { success: true, data: body } };
                },
                delete: async (url, config) => {
                    calls.push({ method: "DELETE", url, config });
                    return { data: { success: true } };
                }
            };
            const mockStorage = {
                getItem: (key) => (key === TOKEN_KEY ? "admin-jwt" : null)
            };

            const client = createCinemaApiClient(mockHttp, mockStorage);

            await client.getCinemas({ status: "active", search: "  Kandy " });
            await client.getCinemaById("c1");
            await client.createCinema({ name: "CineGo Test" });
            await client.updateCinema("c1", { location: "Galle" });
            await client.deactivateCinema("c1");
            await client.getHalls({ cinemaId: "c1" });
            await client.getHallsByCinema("c1", { status: "active" });
            await client.createHall({ cinemaId: "c1", name: "Hall 1" });
            await client.updateHall("h1", { screenType: "IMAX" });
            await client.deactivateHall("h1");

            assert.equal(calls.length, 10);
            assert.deepEqual(calls[0], {
                method: "GET",
                url: "/api/cinemas",
                config: { params: { status: "active", search: "Kandy" } }
            });
            assert.equal(calls[2].url, "/api/cinemas");
            assert.equal(calls[2].config.headers.Authorization, "Bearer admin-jwt");
            assert.equal(calls[6].url, "/api/halls/cinema/c1");
            assert.equal(calls[7].url, "/api/halls");
            assert.equal(calls[7].config.headers.Authorization, "Bearer admin-jwt");
            assert.equal(calls[9].method, "DELETE");
            assert.equal(calls[9].url, "/api/halls/h1");
            assert.equal(calls[9].config.headers.Authorization, "Bearer admin-jwt");
        });
    });
});
