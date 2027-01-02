import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

let vite;
let api;
let historyService;
let originalAdapter;

const bookingId = "507f1f77bcf86cd799439016";
const secondBookingId = "507f1f77bcf86cd799439017";
const showtimeId = "507f1f77bcf86cd799439011";
const seatId = "507f1f77bcf86cd799439012";

before(async () => {
    vite = await createServer({
        server: {
            middlewareMode: true,
            watch: null,
            hmr: false,
            ws: false
        },
        appType: "custom"
    });

    api = (
        await vite.ssrLoadModule("/src/services/api.js")
    ).default;

    historyService = await vite.ssrLoadModule(
        "/src/modules/bookings/services/liveBookingHistoryService.js"
    );

    originalAdapter = api.defaults.adapter;
});

after(async () => {
    if (api) {
        api.defaults.adapter = originalAdapter;
    }

    if (vite) {
        await vite.close();
    }
});

function createBooking(overrides = {}) {
    return {
        _id: bookingId,
        bookingReference: "CG-TEST-001",
        bookingStatus: "confirmed",
        paymentStatus: "paid",
        totalAmount: 1500,

        userId: {
            _id: "507f1f77bcf86cd799439018",
            name: "Test Customer",
            email: "customer@example.com"
        },

        showtimeId: {
            _id: showtimeId,
            startTime: "2030-01-10T10:00:00.000Z",

            movieId: {
                _id: "507f1f77bcf86cd799439014",
                title: "Interstellar",
                duration: 169,
                language: "English"
            },

            hallId: {
                _id: "507f1f77bcf86cd799439013",
                name: "Hall 01",
                screenType: "IMAX",

                cinemaId: {
                    _id: "507f1f77bcf86cd799439015",
                    name: "CineGo Colombo",
                    location: "Colombo"
                }
            }
        },

        seatIds: [
            {
                _id: seatId,
                row: "A",
                seatNumber: 1,
                seatType: "standard"
            }
        ],

        createdAt: "2027-01-01T10:00:00.000Z",
        updatedAt: "2027-01-01T10:00:00.000Z",
        expiresAt: null,
        deletedAt: null,
        checkInStatus: "not_checked_in",
        checkedInAt: null,

        ...overrides
    };
}

function mockResponse(handler, status = 200) {
    api.defaults.adapter = async config => ({
        data: await handler(config),
        status,
        statusText: "OK",
        headers: {},
        config
    });
}

function mockHistory(records) {
    mockResponse(() => ({
        success: true,
        data: records
    }));
}

function createCancelledBooking(overrides = {}) {
    return {
        _id: bookingId,
        bookingStatus: "cancelled",
        paymentStatus: "refunded",
        expiresAt: null,
        deletedAt: null,
        ...overrides
    };
}

test("retrieves live customer booking history", async () => {
    mockHistory([createBooking()]);

    const result = await historyService.getLiveMyBookings();

    assert.equal(result.length, 1);
    assert.equal(result[0]._id, bookingId);
    assert.equal(result[0].simulated, false);
    assert.equal(result[0].paymentSimulated, true);
});

test("uses the correct booking history GET endpoint", async () => {
    let calls = 0;

    mockResponse(config => {
        calls++;

        assert.equal(config.method, "get");
        assert.equal(config.url, "/api/bookings/my");
        assert.equal(config.data, undefined);

        return {
            success: true,
            data: []
        };
    });

    await historyService.getLiveMyBookings();

    assert.equal(calls, 1);
});

test("maps populated booking details correctly", () => {
    const result = historyService.normalizeLiveBooking(
        createBooking()
    );

    assert.equal(result.bookingId, bookingId);
    assert.equal(result.movie.title, "Interstellar");
    assert.equal(result.movie.duration, 169);
    assert.equal(result.cinema.name, "CineGo Colombo");
    assert.equal(result.hall.name, "Hall 01");
    assert.equal(result.hall.screenType, "IMAX");
    assert.equal(result.showtimeId, showtimeId);
    assert.equal(result.customerName, "Test Customer");
    assert.equal(result.selectedSeats[0]._id, seatId);
    assert.equal(result.selectedSeats[0].row, "A");
    assert.equal(result.selectedSeats[0].seatNumber, 1);
    assert.equal(result.seatCount, 1);
    assert.equal(result.ticketPrice, 1500);
    assert.equal(result.totalAmount, 1500);
    assert.equal(result.currency, "LKR");
});

test("returns empty booking history", async () => {
    mockHistory([]);

    assert.deepEqual(
        await historyService.getLiveMyBookings(),
        []
    );
});

test("sorts bookings from newest to oldest", async () => {
    mockHistory([
        createBooking(),
        createBooking({
            _id: secondBookingId,
            createdAt: "2027-01-02T10:00:00.000Z"
        })
    ]);

    const result = await historyService.getLiveMyBookings();

    assert.equal(result[0]._id, secondBookingId);
    assert.equal(result[1]._id, bookingId);
});

test("preserves historical bookings", () => {
    const record = createBooking();

    record.showtimeId.startTime =
        "2020-01-01T10:00:00.000Z";

    const result =
        historyService.normalizeLiveBooking(record);

    assert.equal(result.startTime, record.showtimeId.startTime);
});

test("preserves cancelled and refunded statuses", () => {
    const result = historyService.normalizeLiveBooking(
        createBooking({
            bookingStatus: "cancelled",
            paymentStatus: "refunded"
        })
    );

    assert.equal(result.bookingStatus, "cancelled");
    assert.equal(result.paymentStatus, "refunded");
});

test("preserves ticket check-in details", () => {
    const checkedInAt = "2027-01-02T10:00:00.000Z";

    const result = historyService.normalizeLiveBooking(
        createBooking({
            checkInStatus: "checked_in",
            checkedInAt
        })
    );

    assert.equal(result.checkInStatus, "checked_in");
    assert.equal(result.checkedInAt, checkedInAt);
});

test("forwards booking history cancellation signal", async () => {
    const controller = new AbortController();

    mockResponse(config => {
        assert.equal(config.signal, controller.signal);

        return {
            success: true,
            data: []
        };
    });

    await historyService.getLiveMyBookings({
        signal: controller.signal
    });
});

test("does not mutate original booking data", () => {
    const record = createBooking();
    const original = structuredClone(record);

    const result =
        historyService.normalizeLiveBooking(record);

    result.movie.title = "Changed";
    result.selectedSeats[0].row = "B";

    assert.deepEqual(record, original);
});

const invalidRecords = [
    ["invalid booking ID", { _id: "invalid" }],
    ["empty reference", { bookingReference: "" }],
    ["invalid booking status", { bookingStatus: "unknown" }],
    ["invalid payment status", { paymentStatus: "unknown" }],
    ["negative amount", { totalAmount: -100 }],
    ["string amount", { totalAmount: "1500" }],
    ["infinite amount", { totalAmount: Infinity }],
    ["invalid creation date", { createdAt: "invalid" }],
    ["deleted booking", { deletedAt: "2027-01-01" }],
    ["missing showtime", { showtimeId: null }],
    ["empty seats", { seatIds: [] }],
    ["invalid seat collection", { seatIds: null }],
    ["invalid seat ID", {
        seatIds: [{
            _id: "invalid",
            row: "A",
            seatNumber: 1
        }]
    }],
    ["invalid seat row", {
        seatIds: [{
            _id: seatId,
            row: "",
            seatNumber: 1
        }]
    }],
    ["invalid seat number", {
        seatIds: [{
            _id: seatId,
            row: "A",
            seatNumber: 0
        }]
    }],
    ["fractional seat number", {
        seatIds: [{
            _id: seatId,
            row: "A",
            seatNumber: 1.5
        }]
    }]
];

for (const [name, overrides] of invalidRecords) {
    test(`rejects history record with ${name}`, () => {
        assert.throws(() =>
            historyService.normalizeLiveBooking(
                createBooking(overrides)
            )
        );
    });
}

test("rejects missing movie details", () => {
    const record = createBooking();
    record.showtimeId.movieId = null;

    assert.throws(() =>
        historyService.normalizeLiveBooking(record)
    );
});

test("rejects missing hall details", () => {
    const record = createBooking();
    record.showtimeId.hallId = null;

    assert.throws(() =>
        historyService.normalizeLiveBooking(record)
    );
});

test("rejects missing cinema details", () => {
    const record = createBooking();
    record.showtimeId.hallId.cinemaId = null;

    assert.throws(() =>
        historyService.normalizeLiveBooking(record)
    );
});

test("rejects duplicate booking seats", () => {
    const record = createBooking();

    record.seatIds.push({
        ...record.seatIds[0]
    });

    assert.throws(() =>
        historyService.normalizeLiveBooking(record)
    );
});

test("rejects duplicate booking records", async () => {
    mockHistory([
        createBooking(),
        createBooking()
    ]);

    await assert.rejects(
        historyService.getLiveMyBookings(),
        /Duplicate booking records/
    );
});

test("rejects unsuccessful history response", async () => {
    mockResponse(() => ({
        success: false,
        data: []
    }));

    await assert.rejects(
        historyService.getLiveMyBookings()
    );
});

test("rejects missing history collection", async () => {
    mockResponse(() => ({
        success: true
    }));

    await assert.rejects(
        historyService.getLiveMyBookings()
    );
});

test("rejects unexpected history HTTP status", async () => {
    mockResponse(() => ({
        success: true,
        data: []
    }), 201);

    await assert.rejects(
        historyService.getLiveMyBookings()
    );
});

for (const status of [401, 403, 500]) {
    test(`propagates history API error ${status}`, async () => {
        const error = Object.assign(
            new Error("Request failed"),
            { response: { status } }
        );

        api.defaults.adapter = async () => {
            throw error;
        };

        await assert.rejects(
            historyService.getLiveMyBookings(),
            received => received === error
        );
    });
}

test("propagates history network failure", async () => {
    api.defaults.adapter = async () => {
        throw new Error("Network Error");
    };

    await assert.rejects(
        historyService.getLiveMyBookings(),
        /Network Error/
    );
});

test("cancels a confirmed live booking", async () => {
    mockResponse(() => ({
        success: true,
        data: createCancelledBooking()
    }));

    const result =
        await historyService.cancelLiveBooking(bookingId);

    assert.equal(result._id, bookingId);
    assert.equal(result.bookingStatus, "cancelled");
    assert.equal(result.paymentStatus, "refunded");
    assert.equal(result.expiresAt, null);
});

test("uses correct cancellation PATCH endpoint", async () => {
    let calls = 0;

    mockResponse(config => {
        calls++;

        assert.equal(config.method, "patch");
        assert.equal(
            config.url,
            `/api/bookings/${bookingId}/cancel`
        );

        return {
            success: true,
            data: createCancelledBooking()
        };
    });

    await historyService.cancelLiveBooking(bookingId);

    assert.equal(calls, 1);
});

test("excludes client-controlled cancellation data", async () => {
    mockResponse(config => {
        assert.deepEqual(JSON.parse(config.data), {});

        return {
            success: true,
            data: createCancelledBooking()
        };
    });

    await historyService.cancelLiveBooking(bookingId);
});

test("normalizes uppercase cancellation booking ID", async () => {
    mockResponse(config => {
        assert.equal(
            config.url,
            `/api/bookings/${bookingId}/cancel`
        );

        return {
            success: true,
            data: createCancelledBooking()
        };
    });

    await historyService.cancelLiveBooking(
        bookingId.toUpperCase()
    );
});

test("preserves pending payment after cancellation", async () => {
    mockResponse(() => ({
        success: true,
        data: createCancelledBooking({
            paymentStatus: "pending"
        })
    }));

    const result =
        await historyService.cancelLiveBooking(bookingId);

    assert.equal(result.paymentStatus, "pending");
});

test("preserves failed payment after cancellation", async () => {
    mockResponse(() => ({
        success: true,
        data: createCancelledBooking({
            paymentStatus: "failed"
        })
    }));

    const result =
        await historyService.cancelLiveBooking(bookingId);

    assert.equal(result.paymentStatus, "failed");
});

test("accepts matching uppercase response ID", async () => {
    mockResponse(() => ({
        success: true,
        data: createCancelledBooking({
            _id: bookingId.toUpperCase()
        })
    }));

    const result =
        await historyService.cancelLiveBooking(bookingId);

    assert.equal(result._id.toLowerCase(), bookingId);
});

const invalidCancellationIds = [
    ["missing ID", undefined],
    ["null ID", null],
    ["empty ID", ""],
    ["invalid ID", "invalid"],
    ["numeric ID", 12345],
    ["object ID", {}],
    ["array ID", [bookingId]]
];

for (const [name, id] of invalidCancellationIds) {
    test(`rejects cancellation with ${name}`, async () => {
        let calls = 0;

        mockResponse(() => {
            calls++;

            return {
                success: true,
                data: createCancelledBooking()
            };
        });

        await assert.rejects(
            historyService.cancelLiveBooking(id),
            /Invalid booking ID/
        );

        assert.equal(calls, 0);
    });
}

const invalidCancellationResponses = [
    ["mismatched booking ID", {
        _id: secondBookingId
    }],
    ["missing booking ID", {
        _id: undefined
    }],
    ["invalid booking ID type", {
        _id: 12345
    }],
    ["pending booking status", {
        bookingStatus: "pending"
    }],
    ["confirmed booking status", {
        bookingStatus: "confirmed"
    }],
    ["paid payment status", {
        paymentStatus: "paid"
    }],
    ["invalid payment status", {
        paymentStatus: "unknown"
    }],
    ["missing payment status", {
        paymentStatus: undefined
    }],
    ["remaining booking expiry", {
        expiresAt: "2030-01-01T10:00:00.000Z"
    }],
    ["missing expiry field", {
        expiresAt: undefined
    }],
    ["deleted booking", {
        deletedAt: "2027-01-02T10:00:00.000Z"
    }]
];

for (const [name, overrides] of invalidCancellationResponses) {
    test(`rejects cancellation response with ${name}`, async () => {
        mockResponse(() => ({
            success: true,
            data: createCancelledBooking(overrides)
        }));

        await assert.rejects(
            historyService.cancelLiveBooking(bookingId),
            /Unable to verify booking cancellation/
        );
    });
}

test("rejects unsuccessful cancellation response", async () => {
    mockResponse(() => ({
        success: false,
        data: createCancelledBooking()
    }));

    await assert.rejects(
        historyService.cancelLiveBooking(bookingId)
    );
});

test("rejects missing cancellation response data", async () => {
    mockResponse(() => ({
        success: true
    }));

    await assert.rejects(
        historyService.cancelLiveBooking(bookingId)
    );
});

test("rejects unexpected cancellation HTTP status", async () => {
    mockResponse(() => ({
        success: true,
        data: createCancelledBooking()
    }), 201);

    await assert.rejects(
        historyService.cancelLiveBooking(bookingId)
    );
});

for (const status of [400, 401, 403, 404, 409, 500]) {
    test(`propagates cancellation API error ${status}`, async () => {
        const error = Object.assign(
            new Error("Cancellation request failed"),
            { response: { status } }
        );

        api.defaults.adapter = async () => {
            throw error;
        };

        await assert.rejects(
            historyService.cancelLiveBooking(bookingId),
            received => received === error
        );
    });
}

test("propagates cancellation network failure", async () => {
    let calls = 0;

    api.defaults.adapter = async () => {
        calls++;

        throw new Error("Network Error");
    };

    await assert.rejects(
        historyService.cancelLiveBooking(bookingId),
        /Network Error/
    );

    assert.equal(calls, 1);
});

test("retrieves live admin bookings", async () => {
    mockHistory([createBooking()]);

    const result = await historyService.getLiveAdminBookings();

    assert.equal(result.length, 1);
    assert.equal(result[0]._id, bookingId);
    assert.equal(result[0].customerName, "Test Customer");
    assert.equal(result[0].simulated, false);
});

test("uses correct admin bookings GET endpoint", async () => {
    let calls = 0;

    mockResponse(config => {
        calls++;

        assert.equal(config.method, "get");
        assert.equal(config.url, "/api/bookings");
        assert.equal(config.data, undefined);

        return {
            success: true,
            data: []
        };
    });

    await historyService.getLiveAdminBookings();

    assert.equal(calls, 1);
});

test("returns empty admin booking history", async () => {
    mockHistory([]);

    assert.deepEqual(
        await historyService.getLiveAdminBookings(),
        []
    );
});

test("sorts admin bookings from newest to oldest", async () => {
    mockHistory([
        createBooking(),
        createBooking({
            _id: secondBookingId,
            createdAt: "2027-01-02T10:00:00.000Z"
        })
    ]);

    const result = await historyService.getLiveAdminBookings();

    assert.equal(result[0]._id, secondBookingId);
    assert.equal(result[1]._id, bookingId);
});

test("forwards admin booking cancellation signal", async () => {
    const controller = new AbortController();

    mockResponse(config => {
        assert.equal(config.signal, controller.signal);

        return {
            success: true,
            data: []
        };
    });

    await historyService.getLiveAdminBookings({
        signal: controller.signal
    });
});

test("rejects duplicate admin booking records", async () => {
    mockHistory([
        createBooking(),
        createBooking({
            _id: bookingId.toUpperCase()
        })
    ]);

    await assert.rejects(
        historyService.getLiveAdminBookings(),
        /Duplicate booking records/
    );
});

test("rejects invalid admin booking record", async () => {
    mockHistory([
        createBooking({ totalAmount: -100 })
    ]);

    await assert.rejects(
        historyService.getLiveAdminBookings(),
        /Invalid booking history record/
    );
});

test("rejects unsuccessful admin history response", async () => {
    mockResponse(() => ({
        success: false,
        data: []
    }));

    await assert.rejects(
        historyService.getLiveAdminBookings(),
        /Invalid admin booking history response/
    );
});

test("rejects missing admin booking collection", async () => {
    mockResponse(() => ({
        success: true
    }));

    await assert.rejects(
        historyService.getLiveAdminBookings(),
        /Invalid admin booking history response/
    );
});

test("rejects unexpected admin history HTTP status", async () => {
    mockResponse(() => ({
        success: true,
        data: []
    }), 201);

    await assert.rejects(
        historyService.getLiveAdminBookings(),
        /Invalid admin booking history response/
    );
});

for (const status of [401, 403, 500]) {
    test(`propagates admin history API error ${status}`, async () => {
        const error = Object.assign(
            new Error("Admin history request failed"),
            { response: { status } }
        );

        api.defaults.adapter = async () => {
            throw error;
        };

        await assert.rejects(
            historyService.getLiveAdminBookings(),
            received => received === error
        );
    });
}

test("propagates admin history network failure", async () => {
    let calls = 0;

    api.defaults.adapter = async () => {
        calls++;
        throw new Error("Network Error");
    };

    await assert.rejects(
        historyService.getLiveAdminBookings(),
        /Network Error/
    );

    assert.equal(calls, 1);
});

test("confirms a live admin booking", async () => {
    mockResponse(() => ({
        success: true,
        data: createBooking()
    }));

    const result =
        await historyService.confirmLiveAdminBooking(bookingId);

    assert.equal(result._id, bookingId);
    assert.equal(result.bookingStatus, "confirmed");
    assert.equal(result.paymentStatus, "paid");
    assert.equal(result.expiresAt, null);
});

test("uses correct admin confirmation PUT endpoint", async () => {
    let calls = 0;

    mockResponse(config => {
        calls++;

        assert.equal(config.method, "put");
        assert.equal(config.url, `/api/bookings/${bookingId}`);

        assert.deepEqual(JSON.parse(config.data), {
            bookingStatus: "confirmed",
            paymentStatus: "paid"
        });

        return {
            success: true,
            data: createBooking()
        };
    });

    await historyService.confirmLiveAdminBooking(bookingId);

    assert.equal(calls, 1);
});

test("normalizes uppercase admin confirmation ID", async () => {
    mockResponse(config => {
        assert.equal(config.url, `/api/bookings/${bookingId}`);

        return {
            success: true,
            data: createBooking({
                _id: bookingId.toUpperCase()
            })
        };
    });

    const result = await historyService.confirmLiveAdminBooking(
        bookingId.toUpperCase()
    );

    assert.equal(result._id.toLowerCase(), bookingId);
});

for (const [name, id] of invalidCancellationIds) {
    test(`rejects admin confirmation with ${name}`, async () => {
        let calls = 0;

        mockResponse(() => {
            calls++;

            return {
                success: true,
                data: createBooking()
            };
        });

        await assert.rejects(
            historyService.confirmLiveAdminBooking(id),
            /Invalid booking ID/
        );

        assert.equal(calls, 0);
    });
}

const invalidAdminConfirmationResponses = [
    ["mismatched booking ID", {
        _id: secondBookingId
    }],
    ["missing booking ID", {
        _id: undefined
    }],
    ["invalid booking ID type", {
        _id: 12345
    }],
    ["pending booking status", {
        bookingStatus: "pending"
    }],
    ["cancelled booking status", {
        bookingStatus: "cancelled"
    }],
    ["pending payment status", {
        paymentStatus: "pending"
    }],
    ["refunded payment status", {
        paymentStatus: "refunded"
    }],
    ["missing payment status", {
        paymentStatus: undefined
    }],
    ["remaining booking expiry", {
        expiresAt: "2030-01-01T10:00:00.000Z"
    }],
    ["missing expiry field", {
        expiresAt: undefined
    }],
    ["deleted booking", {
        deletedAt: "2027-01-02T10:00:00.000Z"
    }]
];

for (const [name, overrides] of invalidAdminConfirmationResponses) {
    test(`rejects admin confirmation response with ${name}`, async () => {
        mockResponse(() => ({
            success: true,
            data: createBooking(overrides)
        }));

        await assert.rejects(
            historyService.confirmLiveAdminBooking(bookingId),
            /Unable to verify booking confirmation/
        );
    });
}

test("rejects unsuccessful admin confirmation response", async () => {
    mockResponse(() => ({
        success: false,
        data: createBooking()
    }));

    await assert.rejects(
        historyService.confirmLiveAdminBooking(bookingId),
        /Unable to verify booking confirmation/
    );
});

test("rejects missing admin confirmation response data", async () => {
    mockResponse(() => ({
        success: true
    }));

    await assert.rejects(
        historyService.confirmLiveAdminBooking(bookingId),
        /Unable to verify booking confirmation/
    );
});

test("rejects unexpected admin confirmation HTTP status", async () => {
    mockResponse(() => ({
        success: true,
        data: createBooking()
    }), 201);

    await assert.rejects(
        historyService.confirmLiveAdminBooking(bookingId),
        /Unable to verify booking confirmation/
    );
});

for (const status of [400, 401, 403, 404, 409, 500]) {
    test(`propagates admin confirmation API error ${status}`, async () => {
        const error = Object.assign(
            new Error("Confirmation request failed"),
            { response: { status } }
        );

        api.defaults.adapter = async () => {
            throw error;
        };

        await assert.rejects(
            historyService.confirmLiveAdminBooking(bookingId),
            received => received === error
        );
    });
}

test("does not retry admin confirmation after network failure", async () => {
    let calls = 0;

    api.defaults.adapter = async () => {
        calls++;
        throw new Error("Network Error");
    };

    await assert.rejects(
        historyService.confirmLiveAdminBooking(bookingId),
        /Network Error/
    );

    assert.equal(calls, 1);
});

test("cancels a live admin booking", async () => {
    let calls = 0;

    mockResponse(config => {
        calls++;

        assert.equal(config.method, "patch");
        assert.equal(
            config.url,
            `/api/bookings/${bookingId}/cancel`
        );
        assert.deepEqual(JSON.parse(config.data), {});

        return {
            success: true,
            data: createCancelledBooking()
        };
    });

    const result =
        await historyService.cancelLiveAdminBooking(bookingId);

    assert.equal(result.bookingStatus, "cancelled");
    assert.equal(result.paymentStatus, "refunded");
    assert.equal(calls, 1);
});

test("rejects invalid admin cancellation ID", async () => {
    let calls = 0;

    mockResponse(() => {
        calls++;
        return {};
    });

    await assert.rejects(
        historyService.cancelLiveAdminBooking("invalid"),
        /Invalid booking ID/
    );

    assert.equal(calls, 0);
});

test("rejects invalid admin cancellation response", async () => {
    mockResponse(() => ({
        success: true,
        data: createCancelledBooking({
            bookingStatus: "confirmed"
        })
    }));

    await assert.rejects(
        historyService.cancelLiveAdminBooking(bookingId),
        /Unable to verify booking cancellation/
    );
});

test("propagates admin cancellation conflict", async () => {
    const error = Object.assign(
        new Error("Cancellation conflict"),
        { response: { status: 409 } }
    );

    api.defaults.adapter = async () => {
        throw error;
    };

    await assert.rejects(
        historyService.cancelLiveAdminBooking(bookingId),
        received => received === error
    );
});

test("does not retry admin cancellation after network failure", async () => {
    let calls = 0;

    api.defaults.adapter = async () => {
        calls++;
        throw new Error("Network Error");
    };

    await assert.rejects(
        historyService.cancelLiveAdminBooking(bookingId),
        /Network Error/
    );

    assert.equal(calls, 1);
});

function createDeletedBooking(overrides = {}) {
    return createCancelledBooking({
        deletedAt: "2027-01-02T10:00:00.000Z",
        ...overrides
    });
}

test("soft deletes a live admin booking", async () => {
    mockResponse(() => ({
        success: true,
        data: createDeletedBooking()
    }));

    const result =
        await historyService.deleteLiveAdminBooking(bookingId);

    assert.equal(result._id, bookingId);
    assert.equal(result.bookingStatus, "cancelled");
    assert.equal(result.paymentStatus, "refunded");
    assert.ok(Number.isFinite(Date.parse(result.deletedAt)));
});

test("uses correct admin DELETE endpoint", async () => {
    let calls = 0;

    mockResponse(config => {
        calls++;

        assert.equal(config.method, "delete");
        assert.equal(config.url, `/api/bookings/${bookingId}`);
        assert.equal(config.data, undefined);

        return {
            success: true,
            data: createDeletedBooking()
        };
    });

    await historyService.deleteLiveAdminBooking(bookingId);

    assert.equal(calls, 1);
});

test("normalizes uppercase admin deletion ID", async () => {
    mockResponse(config => {
        assert.equal(config.url, `/api/bookings/${bookingId}`);

        return {
            success: true,
            data: createDeletedBooking({
                _id: bookingId.toUpperCase()
            })
        };
    });

    const result = await historyService.deleteLiveAdminBooking(
        bookingId.toUpperCase()
    );

    assert.equal(result._id.toLowerCase(), bookingId);
});

for (const paymentStatus of ["pending", "failed"]) {
    test(`allows deletion with ${paymentStatus} payment`, async () => {
        mockResponse(() => ({
            success: true,
            data: createDeletedBooking({ paymentStatus })
        }));

        const result =
            await historyService.deleteLiveAdminBooking(bookingId);

        assert.equal(result.paymentStatus, paymentStatus);
    });
}

for (const [name, id] of invalidCancellationIds) {
    test(`rejects admin deletion with ${name}`, async () => {
        let calls = 0;

        mockResponse(() => {
            calls++;

            return {
                success: true,
                data: createDeletedBooking()
            };
        });

        await assert.rejects(
            historyService.deleteLiveAdminBooking(id),
            /Invalid booking ID/
        );

        assert.equal(calls, 0);
    });
}

const invalidAdminDeletionResponses = [
    ["mismatched booking ID", {
        _id: secondBookingId
    }],
    ["missing booking ID", {
        _id: undefined
    }],
    ["invalid booking ID type", {
        _id: 12345
    }],
    ["pending booking status", {
        bookingStatus: "pending"
    }],
    ["confirmed booking status", {
        bookingStatus: "confirmed"
    }],
    ["paid payment status", {
        paymentStatus: "paid"
    }],
    ["invalid payment status", {
        paymentStatus: "unknown"
    }],
    ["missing payment status", {
        paymentStatus: undefined
    }],
    ["null deletion timestamp", {
        deletedAt: null
    }],
    ["missing deletion timestamp", {
        deletedAt: undefined
    }],
    ["invalid deletion timestamp", {
        deletedAt: "invalid-date"
    }],
    ["numeric deletion timestamp", {
        deletedAt: 12345
    }]
];

for (const [name, overrides] of invalidAdminDeletionResponses) {
    test(`rejects admin deletion response with ${name}`, async () => {
        mockResponse(() => ({
            success: true,
            data: createDeletedBooking(overrides)
        }));

        await assert.rejects(
            historyService.deleteLiveAdminBooking(bookingId),
            /Unable to verify booking deletion/
        );
    });
}

test("rejects unsuccessful admin deletion response", async () => {
    mockResponse(() => ({
        success: false,
        data: createDeletedBooking()
    }));

    await assert.rejects(
        historyService.deleteLiveAdminBooking(bookingId),
        /Unable to verify booking deletion/
    );
});

test("rejects missing admin deletion response data", async () => {
    mockResponse(() => ({
        success: true
    }));

    await assert.rejects(
        historyService.deleteLiveAdminBooking(bookingId),
        /Unable to verify booking deletion/
    );
});

test("rejects unexpected admin deletion HTTP status", async () => {
    mockResponse(() => ({
        success: true,
        data: createDeletedBooking()
    }), 201);

    await assert.rejects(
        historyService.deleteLiveAdminBooking(bookingId),
        /Unable to verify booking deletion/
    );
});

for (const status of [400, 401, 403, 404, 409, 500]) {
    test(`propagates admin deletion API error ${status}`, async () => {
        const error = Object.assign(
            new Error("Deletion request failed"),
            { response: { status } }
        );

        api.defaults.adapter = async () => {
            throw error;
        };

        await assert.rejects(
            historyService.deleteLiveAdminBooking(bookingId),
            received => received === error
        );
    });
}

test("does not retry admin deletion after network failure", async () => {
    let calls = 0;

    api.defaults.adapter = async () => {
        calls++;
        throw new Error("Network Error");
    };

    await assert.rejects(
        historyService.deleteLiveAdminBooking(bookingId),
        /Network Error/
    );

    assert.equal(calls, 1);
});