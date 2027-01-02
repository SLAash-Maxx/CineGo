import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    cleanParams,
    createShowtimeApiClient
} from "../../src/modules/showtimes/services/showtimeApiClient.js";

describe("Showtime Frontend API Client", () => {
    it("trims string params and omits blank, null, and undefined values", () => {
        assert.deepEqual(
            cleanParams({
                movieId: "  507f1f77bcf86cd799439011  ",
                date: "   ",
                status: "scheduled",
                hallId: null,
                cinemaId: undefined
            }),
            {
                movieId: "507f1f77bcf86cd799439011",
                status: "scheduled"
            }
        );
    });

    it("throws when created without an HTTP client", () => {
        assert.throws(() => createShowtimeApiClient(null), /HTTP client/);
    });

    it("routes all showtime endpoints and forwards AbortSignal", async () => {
        const calls = [];
        const mockHttp = {
            get: async (url, config) => {
                calls.push({ method: "GET", url, config });
                return { data: { success: true, data: [{ _id: "st1" }] } };
            },
            post: async (url, body) => {
                calls.push({ method: "POST", url, body });
                return { data: { success: true, data: body, message: "ok" } };
            },
            put: async (url, body) => {
                calls.push({ method: "PUT", url, body });
                return { data: { success: true, data: body } };
            },
            patch: async (url) => {
                calls.push({ method: "PATCH", url });
                return { data: { success: true, data: { status: "completed" } } };
            },
            delete: async (url) => {
                calls.push({ method: "DELETE", url });
                return { data: { success: true, data: { status: "cancelled" } } };
            }
        };

        const client = createShowtimeApiClient(mockHttp);
        const controller = new AbortController();

        const list = await client.fetchShowtimes({ status: "scheduled", date: "" }, { signal: controller.signal });
        assert.equal(list.length, 1);
        assert.deepEqual(calls[0], {
            method: "GET",
            url: "/api/showtimes",
            config: { params: { status: "scheduled" }, signal: controller.signal }
        });

        await client.fetchShowtimeStats({ signal: controller.signal });
        await client.createShowtime({ ticketPrice: 1200 });
        await client.bulkCreateShowtimes({ startTimes: ["2030-01-10T05:00:00.000Z"] });
        await client.updateShowtime("id/1", { ticketPrice: 1500 });
        await client.completeShowtime("id/1");
        await client.syncCompletedShowtimes();
        await client.cancelShowtime("id/1");

        assert.equal(calls[1].url, "/api/showtimes/stats");
        assert.equal(calls[2].url, "/api/showtimes");
        assert.equal(calls[3].url, "/api/showtimes/bulk");
        assert.equal(calls[4].url, "/api/showtimes/id%2F1");
        assert.equal(calls[5].url, "/api/showtimes/id%2F1/complete");
        assert.equal(calls[6].url, "/api/showtimes/sync-completed");
        assert.equal(calls[7].url, "/api/showtimes/id%2F1");
    });
});
