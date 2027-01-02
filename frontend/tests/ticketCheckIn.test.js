import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
    parseTicketScanInput,
    normalizeTicketPayload,
    createTicketCheckInService
} from "../src/modules/bookings/services/ticketCheckInClient.js";

function createMockHttpClient(handlers = {}) {
    const calls = [];

    const client = {
        calls,
        async post(url, body, config) {
            calls.push({ method: "post", url, body, config });
            if (handlers.post) {
                return handlers.post(url, body, config);
            }
            return { data: { success: true } };
        },
        async patch(url, body, config) {
            calls.push({ method: "patch", url, body, config });
            if (handlers.patch) {
                return handlers.patch(url, body, config);
            }
            return { data: { success: true } };
        }
    };

    return client;
}

describe("parseTicketScanInput", () => {
    test("detects CINEGO.<ref>.<sig> as qrToken and trims whitespace", () => {
        const token = "CINEGO.CG-20260401-ABC123.9f86d081884c7d65";
        const parsed = parseTicketScanInput(`  ${token}  `);

        assert.deepEqual(parsed, { qrToken: token });
    });

    test("detects plain booking reference and trims whitespace", () => {
        const parsed = parseTicketScanInput("  CG-20260401-ABC123  ");

        assert.deepEqual(parsed, { bookingReference: "CG-20260401-ABC123" });
    });

    test("rejects empty, whitespace-only, and non-string input", () => {
        assert.throws(
            () => parseTicketScanInput(""),
            /booking reference or scan a ticket QR code/i
        );
        assert.throws(
            () => parseTicketScanInput("    "),
            /booking reference or scan a ticket QR code/i
        );
        assert.throws(
            () => parseTicketScanInput(null),
            /booking reference or scan a ticket QR code/i
        );
        assert.throws(
            () => parseTicketScanInput(12345),
            /booking reference or scan a ticket QR code/i
        );
    });
});

describe("normalizeTicketPayload", () => {
    test("parses string payloads via parseTicketScanInput", () => {
        assert.deepEqual(
            normalizeTicketPayload("CINEGO.CG-1001.deadbeef"),
            { qrToken: "CINEGO.CG-1001.deadbeef" }
        );
        assert.deepEqual(
            normalizeTicketPayload("CG-1001"),
            { bookingReference: "CG-1001" }
        );
    });

    test("trims object payloads and rejects empty payloads", () => {
        assert.deepEqual(
            normalizeTicketPayload({ qrToken: "  CINEGO.CG-1001.sig  " }),
            { qrToken: "CINEGO.CG-1001.sig" }
        );
        assert.deepEqual(
            normalizeTicketPayload({ bookingReference: "  CG-1001  " }),
            { bookingReference: "CG-1001" }
        );

        assert.throws(
            () => normalizeTicketPayload({}),
            /QR token or booking reference is required/i
        );
        assert.throws(
            () => normalizeTicketPayload({ qrToken: "   " }),
            /QR token or booking reference is required/i
        );
    });
});

describe("createTicketCheckInService", () => {
    test("requires an HTTP client instance", () => {
        assert.throws(
            () => createTicketCheckInService(),
            /HTTP client instance is required/i
        );
    });

    test("verifyTicket posts qrToken to /api/bookings/ticket/verify", async () => {
        const token = "CINEGO.CG-20260401-ABC123.sig12345";
        const expectedTicket = {
            bookingId: "507f1f77bcf86cd799439011",
            bookingReference: "CG-20260401-ABC123",
            bookingStatus: "confirmed",
            paymentStatus: "paid",
            checkInStatus: "not_checked_in",
            checkedInAt: null,
            customerName: "Asha Perera",
            customerEmail: "asha@example.com",
            movieTitle: "Interstellar",
            cinemaName: "CineGo Colombo",
            hallName: "Hall 01",
            startTime: "2026-04-01T14:30:00.000Z",
            seats: ["A1", "A2"],
            totalAmount: 3000
        };

        const http = createMockHttpClient({
            post: async () => ({
                data: {
                    success: true,
                    message: "Ticket is valid for check-in.",
                    data: {
                        valid: true,
                        canCheckIn: true,
                        reason: "",
                        ticket: expectedTicket
                    }
                }
            })
        });

        const service = createTicketCheckInService(http);
        const controller = new AbortController();
        const result = await service.verifyTicket(
            { qrToken: ` ${token} ` },
            { signal: controller.signal }
        );

        assert.equal(http.calls.length, 1);
        assert.equal(http.calls[0].method, "post");
        assert.equal(http.calls[0].url, "/api/bookings/ticket/verify");
        assert.deepEqual(http.calls[0].body, { qrToken: token });
        assert.equal(http.calls[0].config.signal, controller.signal);

        assert.equal(result.success, true);
        assert.equal(result.data.valid, true);
        assert.equal(result.data.canCheckIn, true);
        assert.equal(result.data.ticket.bookingReference, "CG-20260401-ABC123");
    });

    test("verifyTicket accepts raw booking reference string", async () => {
        const http = createMockHttpClient({
            post: async () => ({
                data: {
                    success: true,
                    message: "Ticket already checked in.",
                    data: {
                        valid: false,
                        canCheckIn: false,
                        reason: "Ticket already checked in.",
                        ticket: {
                            bookingReference: "CG-20260401-XYZ999",
                            checkInStatus: "checked_in"
                        }
                    }
                }
            })
        });

        const service = createTicketCheckInService(http);
        const result = await service.verifyTicket("CG-20260401-XYZ999");

        assert.deepEqual(http.calls[0].body, {
            bookingReference: "CG-20260401-XYZ999"
        });
        assert.equal(result.data.canCheckIn, false);
        assert.equal(result.data.ticket.checkInStatus, "checked_in");
    });

    test("checkInTicket patches /api/bookings/ticket/check-in with bookingReference", async () => {
        const checkedInAt = "2026-04-01T14:05:00.000Z";
        const http = createMockHttpClient({
            patch: async () => ({
                data: {
                    success: true,
                    message: "Ticket checked in successfully.",
                    data: {
                        ticket: {
                            bookingReference: "CG-20260401-ABC123",
                            checkInStatus: "checked_in",
                            checkedInAt
                        }
                    }
                }
            })
        });

        const service = createTicketCheckInService(http);
        const result = await service.checkInTicket({
            bookingReference: "CG-20260401-ABC123"
        });

        assert.equal(http.calls.length, 1);
        assert.equal(http.calls[0].method, "patch");
        assert.equal(http.calls[0].url, "/api/bookings/ticket/check-in");
        assert.deepEqual(http.calls[0].body, {
            bookingReference: "CG-20260401-ABC123"
        });
        assert.equal(result.success, true);
        assert.equal(result.data.ticket.checkInStatus, "checked_in");
        assert.equal(result.data.ticket.checkedInAt, checkedInAt);
    });

    test("checkInTicket surfaces 409 conflict status and server message", async () => {
        const http = createMockHttpClient({
            patch: async () => {
                const error = new Error("Conflict");
                error.response = {
                    status: 409,
                    data: {
                        success: false,
                        message: "Ticket has already been checked in.",
                        data: {
                            ticket: {
                                bookingReference: "CG-20260401-ABC123",
                                checkInStatus: "checked_in"
                            }
                        }
                    }
                };
                throw error;
            }
        });

        const service = createTicketCheckInService(http);

        await assert.rejects(
            () => service.checkInTicket({ bookingReference: "CG-20260401-ABC123" }),
            (err) => {
                assert.equal(err.message, "Ticket has already been checked in.");
                assert.equal(err.status, 409);
                assert.equal(err.data.ticket.checkInStatus, "checked_in");
                return true;
            }
        );
    });

    test("rejects empty payloads before calling HTTP client", async () => {
        const http = createMockHttpClient();
        const service = createTicketCheckInService(http);

        await assert.rejects(
            () => service.verifyTicket({}),
            /QR token or booking reference is required/i
        );
        await assert.rejects(
            () => service.checkInTicket({ qrToken: "   " }),
            /QR token or booking reference is required/i
        );

        assert.equal(http.calls.length, 0);
    });
});
