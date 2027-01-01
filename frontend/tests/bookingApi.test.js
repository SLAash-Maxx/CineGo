import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

let vite;
let api;
let bookingApi;
let showtimeService;
let seatService;
let originalAdapter;

const showtimeId = "507f1f77bcf86cd799439011";
const seatId = "507f1f77bcf86cd799439012";
const hallId = "507f1f77bcf86cd799439013";

const selection = {
    showtimeId,
    seatIds: [seatId]
};

const showtimeUrl = `/api/showtimes/${showtimeId}`;
const seatUrl = `/api/seats/availability/${showtimeId}`;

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

    bookingApi = await vite.ssrLoadModule(
        "/src/modules/bookings/services/bookingApi.js"
    );

    showtimeService = await vite.ssrLoadModule(
        "/src/modules/bookings/services/checkoutShowtimeService.js"
    );

    seatService = await vite.ssrLoadModule(
        "/src/modules/bookings/services/checkoutSeatService.js"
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

function createShowtimeResponse() {
    return {
        success: true,
        data: {
            _id: showtimeId,
            status: "scheduled",
            startTime: new Date(
                Date.now() + 86400000
            ).toISOString(),
            ticketPrice: 1500,

            movieId: {
                _id: "507f1f77bcf86cd799439014",
                title: "Interstellar",
                language: "English",
                duration: 169,
                status: "active"
            },

            hallId: {
                _id: hallId,
                name: "Hall 01",
                screenType: "IMAX",

                cinemaId: {
                    _id: "507f1f77bcf86cd799439015",
                    name: "CineGo Colombo"
                }
            }
        }
    };
}

function createSeatResponse() {
    return {
        success: true,
        showtimeId,
        hallId,
        data: [
            {
                _id: seatId,
                row: "A",
                seatNumber: 1,
                seatType: "standard",
                status: "active",
                availability: "held"
            }
        ]
    };
}

function mockResponse(handler) {
    api.defaults.adapter = async (config) => {
        const data = await handler(config);

        return {
            data,
            status: 200,
            statusText: "OK",
            headers: {},
            config
        };
    };
}

function validResponse(config) {
    if (config.url === showtimeUrl) {
        return createShowtimeResponse();
    }

    if (config.url === seatUrl) {
        return createSeatResponse();
    }

    throw new Error("Unexpected API request.");
}

test("fetches showtime using correct GET endpoint", async () => {
    mockResponse((config) => {
        assert.equal(config.method, "get");
        assert.equal(config.url, showtimeUrl);

        return createShowtimeResponse();
    });

    const result =
        await showtimeService.fetchCheckoutShowtime(showtimeId);

    assert.equal(result.movie.title, "Interstellar");
    assert.equal(result.ticketPrice, 1500);
});

test("fetches selected seats using correct GET endpoint", async () => {
    mockResponse((config) => {
        assert.equal(config.method, "get");
        assert.equal(config.url, seatUrl);

        return createSeatResponse();
    });

    const result =
        await seatService.fetchCheckoutSeats(selection);

    assert.equal(result.selectedSeats.length, 1);
    assert.equal(result.selectedSeats[0]._id, seatId);
});

test("combines live showtime and seat responses", async () => {
    mockResponse(validResponse);

    const result =
        await bookingApi.getCheckoutData(selection);

    assert.equal(result.showtimeId, showtimeId);
    assert.equal(result.movie.title, "Interstellar");
    assert.equal(result.cinema.name, "CineGo Colombo");
    assert.equal(result.ticketPrice, 1500);
    assert.equal(result.selectedSeats.length, 1);
    assert.equal(result.simulated, false);
});

test("calls each checkout endpoint exactly once", async () => {
    const requests = [];

    mockResponse((config) => {
        requests.push(config.url);
        return validResponse(config);
    });

    await bookingApi.getCheckoutData(selection);

    assert.equal(requests.length, 2);

    assert.equal(
        requests.filter(url => url === showtimeUrl).length,
        1
    );

    assert.equal(
        requests.filter(url => url === seatUrl).length,
        1
    );
});

test("forwards cancellation signal to both APIs", async () => {
    const controller = new AbortController();

    mockResponse((config) => {
        assert.equal(config.signal, controller.signal);
        return validResponse(config);
    });

    await bookingApi.getCheckoutData(selection, {
        signal: controller.signal
    });
});

test("rejects invalid selection before sending requests", async () => {
    let requests = 0;

    mockResponse((config) => {
        requests++;
        return validResponse(config);
    });

    await assert.rejects(
        () => bookingApi.getCheckoutData({
            showtimeId: "invalid",
            seatIds: [seatId]
        }),
        /Invalid showtime ID/
    );

    assert.equal(requests, 0);
});

test("propagates showtime API errors", async () => {
    mockResponse((config) => {
        if (config.url === showtimeUrl) {
            throw new Error("Showtime not found.");
        }

        return validResponse(config);
    });

    await assert.rejects(
        () => bookingApi.getCheckoutData(selection),
        /Showtime not found/
    );
});

test("propagates seat availability API errors", async () => {
    mockResponse((config) => {
        if (config.url === seatUrl) {
            throw new Error("Seat availability unavailable.");
        }

        return validResponse(config);
    });

    await assert.rejects(
        () => bookingApi.getCheckoutData(selection),
        /Seat availability unavailable/
    );
});

test("rejects seats that are no longer held", async () => {
    mockResponse((config) => {
        if (config.url === seatUrl) {
            const response = createSeatResponse();

            response.data[0].availability = "available";

            return response;
        }

        return validResponse(config);
    });

    await assert.rejects(
        () => bookingApi.getCheckoutData(selection),
        /no longer available/
    );
});

test("rejects mismatched cinema hall responses", async () => {
    mockResponse((config) => {
        if (config.url === seatUrl) {
            const response = createSeatResponse();

            response.hallId = "507f1f77bcf86cd799439099";

            return response;
        }

        return validResponse(config);
    });

    await assert.rejects(
        () => bookingApi.getCheckoutData(selection),
        /Checkout cinema hall mismatch/
    );
});

test("ignores client-supplied ticket prices", async () => {
    mockResponse(validResponse);

    const result = await bookingApi.getCheckoutData({
        ...selection,
        ticketPrice: 1,
        totalAmount: 1
    });

    assert.equal(result.ticketPrice, 1500);
    assert.equal(result.totalAmount, undefined);
});

test("rejects cancelled showtime responses", async () => {
    mockResponse((config) => {
        if (config.url === showtimeUrl) {
            const response = createShowtimeResponse();

            response.data.status = "cancelled";

            return response;
        }

        return validResponse(config);
    });

    await assert.rejects(
        () => bookingApi.getCheckoutData(selection),
        /no longer available/
    );
});

const bookingId = "507f1f77bcf86cd799439016";

function createBookingResponse(overrides = {}) {
    return {
        success: true,
        data: {
            _id: bookingId,
            bookingReference: "CG-TEST-001",
            showtimeId,
            seatIds: [seatId],
            bookingStatus: "pending",
            paymentStatus: "pending",
            totalAmount: 1500,
            ...overrides
        }
    };
}

function mockBookingResponse(handler, status = 201) {
    api.defaults.adapter = async (config) => {
        const data = await handler(config);

        return {
            data,
            status,
            statusText: "Created",
            headers: {},
            config
        };
    };
}

test("creates a valid live booking", async () => {
    mockBookingResponse(() => createBookingResponse());

    const result =
        await bookingApi.createLiveBooking(selection);

    assert.equal(result._id, bookingId);
    assert.equal(result.bookingStatus, "pending");
    assert.equal(result.paymentStatus, "pending");
    assert.equal(result.totalAmount, 1500);
});

test("uses correct booking POST endpoint", async () => {
    let requests = 0;

    mockBookingResponse((config) => {
        requests++;

        assert.equal(config.method, "post");
        assert.equal(config.url, "/api/bookings");

        return createBookingResponse();
    });

    await bookingApi.createLiveBooking(selection);

    assert.equal(requests, 1);
});

test("sends correct booking request payload", async () => {
    mockBookingResponse((config) => {
        assert.deepEqual(
            JSON.parse(config.data),
            selection
        );

        return createBookingResponse();
    });

    await bookingApi.createLiveBooking(selection);
});

test("excludes client-supplied pricing", async () => {
    mockBookingResponse((config) => {
        const payload = JSON.parse(config.data);

        assert.deepEqual(payload, selection);

        return createBookingResponse();
    });

    const result = await bookingApi.createLiveBooking({
        ...selection,
        ticketPrice: 1,
        totalAmount: 1
    });

    assert.equal(result.totalAmount, 1500);
});

test("excludes client-supplied user and status fields", async () => {
    mockBookingResponse((config) => {
        assert.deepEqual(
            JSON.parse(config.data),
            selection
        );

        return createBookingResponse();
    });

    await bookingApi.createLiveBooking({
        ...selection,
        userId: bookingId,
        role: "admin",
        bookingStatus: "confirmed",
        paymentStatus: "paid"
    });
});

test("normalizes uppercase booking selection IDs", async () => {
    mockBookingResponse((config) => {
        assert.deepEqual(
            JSON.parse(config.data),
            selection
        );

        return createBookingResponse();
    });

    await bookingApi.createLiveBooking({
        showtimeId: showtimeId.toUpperCase(),
        seatIds: [seatId.toUpperCase()]
    });
});

const invalidBookingSelections = [
    {
        name: "invalid showtime",
        value: {
            showtimeId: "invalid",
            seatIds: [seatId]
        }
    },
    {
        name: "empty seat selection",
        value: {
            showtimeId,
            seatIds: []
        }
    },
    {
        name: "duplicate seats",
        value: {
            showtimeId,
            seatIds: [seatId, seatId]
        }
    },
    {
        name: "invalid seat ID",
        value: {
            showtimeId,
            seatIds: ["invalid"]
        }
    }
];

for (const scenario of invalidBookingSelections) {
    test(`rejects ${scenario.name} before booking request`, async () => {
        let requests = 0;

        mockBookingResponse(() => {
            requests++;
            return createBookingResponse();
        });

        await assert.rejects(
            () => bookingApi.createLiveBooking(scenario.value)
        );

        assert.equal(requests, 0);
    });
}

for (const scenario of [
    {
        status: 401,
        message: "Authentication required"
    },
    {
        status: 403,
        message: "Access denied"
    },
    {
        status: 409,
        message: "Seat reservation conflict"
    },
    {
        status: 500,
        message: "Internal server error"
    }
]) {
    test(`propagates booking API error ${scenario.status}`, async () => {
        const error = new Error(scenario.message);

        error.response = {
            status: scenario.status,
            data: {
                success: false,
                message: scenario.message
            }
        };

        mockBookingResponse(() => {
            throw error;
        });

        await assert.rejects(
            () => bookingApi.createLiveBooking(selection),
            (received) => {
                assert.equal(received, error);
                assert.equal(
                    received.response.status,
                    scenario.status
                );

                return true;
            }
        );
    });
}

const invalidBookingResponses = [
    {
        name: "unsuccessful response",
        value: {
            success: false,
            data: null
        }
    },
    {
        name: "missing booking data",
        value: {
            success: true
        }
    },
    {
        name: "invalid booking ID",
        value: createBookingResponse({
            _id: "invalid"
        })
    },
    {
        name: "empty booking reference",
        value: createBookingResponse({
            bookingReference: ""
        })
    },
    {
        name: "incorrect booking status",
        value: createBookingResponse({
            bookingStatus: "confirmed"
        })
    },
    {
        name: "incorrect payment status",
        value: createBookingResponse({
            paymentStatus: "paid"
        })
    },
    {
        name: "negative total amount",
        value: createBookingResponse({
            totalAmount: -1500
        })
    },
    {
        name: "non-numeric total amount",
        value: createBookingResponse({
            totalAmount: "1500"
        })
    },
    {
        name: "infinite total amount",
        value: createBookingResponse({
            totalAmount: Infinity
        })
    }
];

for (const scenario of invalidBookingResponses) {
    test(`rejects booking response with ${scenario.name}`, async () => {
        mockBookingResponse(() => scenario.value);

        await assert.rejects(
            () => bookingApi.createLiveBooking(selection),
            /Invalid booking creation response/
        );
    });
}

test("rejects unexpected booking response status", async () => {
    mockBookingResponse(
        () => createBookingResponse(),
        200
    );

    await assert.rejects(
        () => bookingApi.createLiveBooking(selection),
        /Invalid booking creation response/
    );
});

test("forwards booking request cancellation signal", async () => {
    const controller = new AbortController();

    mockBookingResponse((config) => {
        assert.equal(
            config.signal,
            controller.signal
        );

        return createBookingResponse();
    });

    await bookingApi.createLiveBooking(selection, {
        signal: controller.signal
    });
});

test("propagates booking network failures", async () => {
    mockBookingResponse(() => {
        throw new Error("Network Error");
    });

    await assert.rejects(
        () => bookingApi.createLiveBooking(selection),
        /Network Error/
    );
});

const secondResponseSeatId = "507f1f77bcf86cd799439019";

const invalidBookingEntityResponses = [
    {
        name: "mismatched showtime",
        overrides: { showtimeId: bookingId },
        expected: /mismatched showtime/
    },
    {
        name: "missing showtime",
        overrides: { showtimeId: undefined },
        expected: /mismatched showtime/
    },
    {
        name: "invalid showtime type",
        overrides: { showtimeId: 123 },
        expected: /mismatched showtime/
    },
    {
        name: "missing seat collection",
        overrides: { seatIds: undefined },
        expected: /invalid seat details/
    },
    {
        name: "invalid seat collection",
        overrides: { seatIds: seatId },
        expected: /invalid seat details/
    },
    {
        name: "empty seat collection",
        overrides: { seatIds: [] },
        expected: /invalid seat details/
    },
    {
        name: "unexpected additional seat",
        overrides: {
            seatIds: [seatId, secondResponseSeatId]
        },
        expected: /invalid seat details/
    },
    {
        name: "mismatched seat",
        overrides: {
            seatIds: [secondResponseSeatId]
        },
        expected: /mismatched seats/
    },
    {
        name: "invalid seat ID type",
        overrides: { seatIds: [123] },
        expected: /mismatched seats/
    },
    {
        name: "sparse seat collection",
        overrides: { seatIds: new Array(1) },
        expected: /mismatched seats/
    }
];

for (const scenario of invalidBookingEntityResponses) {
    test(`rejects booking response with ${scenario.name}`, async () => {
        mockBookingResponse(() =>
            createBookingResponse(scenario.overrides)
        );

        await assert.rejects(
            () => bookingApi.createLiveBooking(selection),
            scenario.expected
        );
    });
}

test("rejects duplicate returned seat IDs", async () => {
    mockBookingResponse(() =>
        createBookingResponse({
            seatIds: [seatId, seatId]
        })
    );

    await assert.rejects(
        () => bookingApi.createLiveBooking({
            showtimeId,
            seatIds: [seatId, secondResponseSeatId]
        }),
        /mismatched seats/
    );
});

test("accepts matching seats in a different order", async () => {
    mockBookingResponse(() =>
        createBookingResponse({
            seatIds: [secondResponseSeatId, seatId]
        })
    );

    const result = await bookingApi.createLiveBooking({
        showtimeId,
        seatIds: [seatId, secondResponseSeatId]
    });

    assert.equal(result._id, bookingId);
});

test("accepts matching uppercase response IDs", async () => {
    mockBookingResponse(() =>
        createBookingResponse({
            showtimeId: showtimeId.toUpperCase(),
            seatIds: [seatId.toUpperCase()]
        })
    );

    const result =
        await bookingApi.createLiveBooking(selection);

    assert.equal(result._id, bookingId);
});

test("rejects case-insensitive duplicate returned seats", async () => {
    mockBookingResponse(() =>
        createBookingResponse({
            seatIds: [seatId, seatId.toUpperCase()]
        })
    );

    await assert.rejects(
        () => bookingApi.createLiveBooking({
            showtimeId,
            seatIds: [seatId, secondResponseSeatId]
        }),
        /mismatched seats/
    );
});

function createPendingPaymentBooking(overrides = {}) {
    return {
        _id: bookingId,
        bookingReference: "CG-TEST-001",
        showtimeId,
        seatIds: [seatId],
        bookingStatus: "pending",
        paymentStatus: "pending",
        totalAmount: 1500,
        expiresAt: new Date(
            Date.now() + 600000
        ).toISOString(),
        ...overrides
    };
}

function createPaidBookingResponse(overrides = {}) {
    return {
        success: true,
        data: {
            ...createPendingPaymentBooking(),
            bookingStatus: "confirmed",
            paymentStatus: "paid",
            expiresAt: null,
            ...overrides
        }
    };
}

function mockPaymentResponse(handler, status = 200) {
    api.defaults.adapter = async (config) => ({
        data: await handler(config),
        status,
        statusText: "OK",
        headers: {},
        config
    });
}

test("processes a valid live payment", async () => {
    mockPaymentResponse(() =>
        createPaidBookingResponse()
    );

    const result = await bookingApi.processLivePayment(
        createPendingPaymentBooking()
    );

    assert.equal(result._id, bookingId);
    assert.equal(result.bookingStatus, "confirmed");
    assert.equal(result.paymentStatus, "paid");
    assert.equal(result.totalAmount, 1500);
    assert.equal(result.expiresAt, null);
});

test("uses the correct payment POST endpoint", async () => {
    let calls = 0;

    mockPaymentResponse((config) => {
        calls++;

        assert.equal(config.method, "post");
        assert.equal(
            config.url,
            `/api/bookings/${bookingId}/payment`
        );

        return createPaidBookingResponse();
    });

    await bookingApi.processLivePayment(
        createPendingPaymentBooking()
    );

    assert.equal(calls, 1);
});

test("does not send client-controlled payment details", async () => {
    mockPaymentResponse((config) => {
        const payload =
            typeof config.data === "string"
                ? JSON.parse(config.data)
                : config.data;

        assert.deepEqual(payload, {});

        return createPaidBookingResponse();
    });

    await bookingApi.processLivePayment(
        createPendingPaymentBooking({
            userId: "untrusted-user",
            role: "admin",
            currency: "USD"
        })
    );
});

test("normalizes uppercase payment booking IDs", async () => {
    mockPaymentResponse((config) => {
        assert.equal(
            config.url,
            `/api/bookings/${bookingId}/payment`
        );

        return createPaidBookingResponse();
    });

    await bookingApi.processLivePayment(
        createPendingPaymentBooking({
            _id: bookingId.toUpperCase()
        })
    );
});

test("forwards payment request cancellation signal", async () => {
    const controller = new AbortController();

    mockPaymentResponse((config) => {
        assert.equal(config.signal, controller.signal);

        return createPaidBookingResponse();
    });

    await bookingApi.processLivePayment(
        createPendingPaymentBooking(),
        { signal: controller.signal }
    );
});

test("accepts a valid zero-amount live payment", async () => {
    mockPaymentResponse(() =>
        createPaidBookingResponse({
            totalAmount: 0
        })
    );

    const result = await bookingApi.processLivePayment(
        createPendingPaymentBooking({
            totalAmount: 0
        })
    );

    assert.equal(result.totalAmount, 0);
});

const invalidPendingPayments = [
    {
        name: "missing booking",
        booking: null
    },
    {
        name: "invalid booking ID",
        overrides: { _id: "invalid" }
    },
    {
        name: "missing booking reference",
        overrides: { bookingReference: "" }
    },
    {
        name: "confirmed booking",
        overrides: { bookingStatus: "confirmed" }
    },
    {
        name: "cancelled booking",
        overrides: { bookingStatus: "cancelled" }
    },
    {
        name: "already paid booking",
        overrides: { paymentStatus: "paid" }
    },
    {
        name: "negative amount",
        overrides: { totalAmount: -100 }
    },
    {
        name: "non-numeric amount",
        overrides: { totalAmount: "1500" }
    },
    {
        name: "infinite amount",
        overrides: { totalAmount: Infinity }
    },
    {
        name: "invalid showtime",
        overrides: { showtimeId: "invalid" }
    },
    {
        name: "empty seats",
        overrides: { seatIds: [] }
    },
    {
        name: "duplicate seats",
        overrides: { seatIds: [seatId, seatId] }
    },
    {
        name: "invalid seat ID",
        overrides: { seatIds: ["invalid"] }
    }
];

for (const scenario of invalidPendingPayments) {
    test(
        `rejects payment with ${scenario.name} before API request`,
        async () => {
            let calls = 0;

            mockPaymentResponse(() => {
                calls++;
                return createPaidBookingResponse();
            });

            const pending =
                scenario.booking === null
                    ? null
                    : createPendingPaymentBooking(
                        scenario.overrides
                    );

            await assert.rejects(
                () => bookingApi.processLivePayment(pending)
            );

            assert.equal(calls, 0);
        }
    );
}

const invalidPaidBookingResponses = [
    {
        name: "mismatched booking ID",
        overrides: {
            _id: "507f1f77bcf86cd799439099"
        }
    },
    {
        name: "missing booking ID",
        overrides: { _id: undefined }
    },
    {
        name: "mismatched booking reference",
        overrides: {
            bookingReference: "CG-WRONG"
        }
    },
    {
        name: "pending booking status",
        overrides: { bookingStatus: "pending" }
    },
    {
        name: "cancelled booking status",
        overrides: { bookingStatus: "cancelled" }
    },
    {
        name: "pending payment status",
        overrides: { paymentStatus: "pending" }
    },
    {
        name: "refunded payment status",
        overrides: { paymentStatus: "refunded" }
    },
    {
        name: "mismatched payment amount",
        overrides: { totalAmount: 1 }
    },
    {
        name: "non-numeric payment amount",
        overrides: { totalAmount: "1500" }
    },
    {
        name: "infinite payment amount",
        overrides: { totalAmount: Infinity }
    },
    {
        name: "remaining booking expiry",
        overrides: {
            expiresAt: new Date().toISOString()
        }
    },
    {
        name: "missing expiry field",
        overrides: { expiresAt: undefined }
    },
    {
        name: "mismatched showtime",
        overrides: {
            showtimeId: "507f1f77bcf86cd799439099"
        }
    },
    {
        name: "mismatched seat",
        overrides: {
            seatIds: [secondResponseSeatId]
        }
    },
    {
        name: "missing seats",
        overrides: { seatIds: undefined }
    },
    {
        name: "additional seats",
        overrides: {
            seatIds: [seatId, secondResponseSeatId]
        }
    },
    {
        name: "duplicate seats",
        overrides: {
            seatIds: [seatId, seatId]
        }
    },
    {
        name: "invalid seat ID",
        overrides: { seatIds: ["invalid"] }
    },
    {
        name: "sparse seat collection",
        overrides: { seatIds: new Array(1) }
    }
];

for (const scenario of invalidPaidBookingResponses) {
    test(
        `rejects payment response with ${scenario.name}`,
        async () => {
            mockPaymentResponse(() =>
                createPaidBookingResponse(
                    scenario.overrides
                )
            );

            await assert.rejects(
                () => bookingApi.processLivePayment(
                    createPendingPaymentBooking()
                )
            );
        }
    );
}

test("rejects unsuccessful payment response", async () => {
    mockPaymentResponse(() => ({
        ...createPaidBookingResponse(),
        success: false
    }));

    await assert.rejects(
        () => bookingApi.processLivePayment(
            createPendingPaymentBooking()
        )
    );
});

test("rejects missing paid booking data", async () => {
    mockPaymentResponse(() => ({
        success: true,
        data: null
    }));

    await assert.rejects(
        () => bookingApi.processLivePayment(
            createPendingPaymentBooking()
        )
    );
});

test("rejects unexpected payment HTTP status", async () => {
    mockPaymentResponse(
        () => createPaidBookingResponse(),
        201
    );

    await assert.rejects(
        () => bookingApi.processLivePayment(
            createPendingPaymentBooking()
        )
    );
});

test("accepts matching payment seats in different order", async () => {
    mockPaymentResponse(() =>
        createPaidBookingResponse({
            seatIds: [secondResponseSeatId, seatId]
        })
    );

    const result = await bookingApi.processLivePayment(
        createPendingPaymentBooking({
            seatIds: [seatId, secondResponseSeatId]
        })
    );

    assert.equal(result.paymentStatus, "paid");
});

test("accepts matching uppercase payment response IDs", async () => {
    mockPaymentResponse(() =>
        createPaidBookingResponse({
            _id: bookingId.toUpperCase(),
            showtimeId: showtimeId.toUpperCase(),
            seatIds: [seatId.toUpperCase()]
        })
    );

    const result = await bookingApi.processLivePayment(
        createPendingPaymentBooking()
    );

    assert.equal(result.paymentStatus, "paid");
});

for (const status of [401, 403, 404, 409, 500]) {
    test(`propagates payment API error ${status}`, async () => {
        const error = new Error("Payment request failed");

        error.response = {
            status,
            data: {
                success: false,
                message: "Payment request failed"
            }
        };

        api.defaults.adapter = async () => {
            throw error;
        };

        await assert.rejects(
            () => bookingApi.processLivePayment(
                createPendingPaymentBooking()
            ),
            (received) => {
                assert.equal(
                    received.response?.status,
                    status
                );

                return true;
            }
        );
    });
}

test("propagates payment network failures", async () => {
    api.defaults.adapter = async () => {
        throw new Error("Network Error");
    };

    await assert.rejects(
        () => bookingApi.processLivePayment(
            createPendingPaymentBooking()
        ),
        /Network Error/
    );
});

test("does not mutate the original pending booking", async () => {
    const pending = createPendingPaymentBooking();
    const original = structuredClone(pending);

    mockPaymentResponse(() =>
        createPaidBookingResponse()
    );

    await bookingApi.processLivePayment(pending);

    assert.deepEqual(pending, original);
});

test("recovers a successfully completed payment", async () => {
    mockPaymentResponse(() =>
        createPaidBookingResponse()
    );

    const result = await bookingApi.recoverLivePayment(
        createPendingPaymentBooking()
    );

    assert.equal(result.outcome, "confirmed");
    assert.equal(result.booking.paymentStatus, "paid");
    assert.equal(result.booking.bookingStatus, "confirmed");
});

test("uses GET endpoint without resubmitting payment", async () => {
    let calls = 0;

    mockPaymentResponse((config) => {
        calls++;

        assert.equal(config.method, "get");
        assert.equal(
            config.url,
            `/api/bookings/${bookingId}`
        );

        assert.equal(config.data, undefined);

        return createPaidBookingResponse();
    });

    await bookingApi.recoverLivePayment(
        createPendingPaymentBooking()
    );

    assert.equal(calls, 1);
});

test("recovers an active pending booking", async () => {
    mockPaymentResponse(() => ({
        success: true,
        data: createPendingPaymentBooking()
    }));

    const result = await bookingApi.recoverLivePayment(
        createPendingPaymentBooking()
    );

    assert.equal(result.outcome, "pending");
});

test("identifies an expired pending booking", async () => {
    mockPaymentResponse(() => ({
        success: true,
        data: createPendingPaymentBooking({
            expiresAt: new Date(
                Date.now() - 60000
            ).toISOString()
        })
    }));

    const result = await bookingApi.recoverLivePayment(
        createPendingPaymentBooking()
    );

    assert.equal(result.outcome, "expired");
});

test("identifies a cancelled booking", async () => {
    mockPaymentResponse(() => ({
        success: true,
        data: createPendingPaymentBooking({
            bookingStatus: "cancelled",
            expiresAt: null
        })
    }));

    const result = await bookingApi.recoverLivePayment(
        createPendingPaymentBooking()
    );

    assert.equal(result.outcome, "cancelled");
});

test("identifies a cancelled refunded booking", async () => {
    mockPaymentResponse(() => ({
        success: true,
        data: createPendingPaymentBooking({
            bookingStatus: "cancelled",
            paymentStatus: "refunded",
            expiresAt: null
        })
    }));

    const result = await bookingApi.recoverLivePayment(
        createPendingPaymentBooking()
    );

    assert.equal(result.outcome, "cancelled");
});

test("forwards recovery cancellation signal", async () => {
    const controller = new AbortController();

    mockPaymentResponse((config) => {
        assert.equal(config.signal, controller.signal);

        return createPaidBookingResponse();
    });

    await bookingApi.recoverLivePayment(
        createPendingPaymentBooking(),
        { signal: controller.signal }
    );
});

const invalidRecoveryInputs = [
    {
        name: "missing booking",
        booking: null
    },
    {
        name: "invalid booking ID",
        overrides: { _id: "invalid" }
    },
    {
        name: "empty reference",
        overrides: { bookingReference: "" }
    },
    {
        name: "negative amount",
        overrides: { totalAmount: -1 }
    },
    {
        name: "invalid amount",
        overrides: { totalAmount: "1500" }
    },
    {
        name: "invalid showtime",
        overrides: { showtimeId: "invalid" }
    },
    {
        name: "duplicate seats",
        overrides: { seatIds: [seatId, seatId] }
    },
    {
        name: "empty seats",
        overrides: { seatIds: [] }
    }
];

for (const scenario of invalidRecoveryInputs) {
    test(
        `rejects recovery with ${scenario.name} before API request`,
        async () => {
            let calls = 0;

            mockPaymentResponse(() => {
                calls++;
                return createPaidBookingResponse();
            });

            const pending =
                scenario.booking === null
                    ? null
                    : createPendingPaymentBooking(
                        scenario.overrides
                    );

            await assert.rejects(
                () => bookingApi.recoverLivePayment(pending)
            );

            assert.equal(calls, 0);
        }
    );
}

const invalidRecoveryResponses = [
    {
        name: "mismatched booking ID",
        overrides: {
            _id: "507f1f77bcf86cd799439099"
        }
    },
    {
        name: "mismatched reference",
        overrides: {
            bookingReference: "CG-WRONG"
        }
    },
    {
        name: "mismatched amount",
        overrides: { totalAmount: 1 }
    },
    {
        name: "deleted booking",
        overrides: {
            deletedAt: new Date().toISOString()
        }
    },
    {
        name: "mismatched showtime",
        overrides: {
            showtimeId: "507f1f77bcf86cd799439099"
        }
    },
    {
        name: "mismatched seats",
        overrides: {
            seatIds: [secondResponseSeatId]
        }
    },
    {
        name: "additional seats",
        overrides: {
            seatIds: [seatId, secondResponseSeatId]
        }
    },
    {
        name: "duplicate seats",
        overrides: {
            seatIds: [seatId, seatId]
        }
    },
    {
        name: "missing seats",
        overrides: { seatIds: undefined }
    },
    {
        name: "confirmed but unpaid booking",
        overrides: { paymentStatus: "pending" }
    },
    {
        name: "pending but paid booking",
        overrides: { bookingStatus: "pending" }
    },
    {
        name: "confirmed booking with expiry",
        overrides: {
            expiresAt: new Date().toISOString()
        }
    },
    {
        name: "unknown booking status",
        overrides: { bookingStatus: "unknown" }
    }
];

for (const scenario of invalidRecoveryResponses) {
    test(
        `rejects recovery response with ${scenario.name}`,
        async () => {
            mockPaymentResponse(() =>
                createPaidBookingResponse(
                    scenario.overrides
                )
            );

            await assert.rejects(
                () => bookingApi.recoverLivePayment(
                    createPendingPaymentBooking()
                )
            );
        }
    );
}

test("rejects pending recovery with invalid expiry", async () => {
    mockPaymentResponse(() => ({
        success: true,
        data: createPendingPaymentBooking({
            expiresAt: "invalid"
        })
    }));

    await assert.rejects(
        () => bookingApi.recoverLivePayment(
            createPendingPaymentBooking()
        ),
        /Invalid booking expiry/
    );
});

test("rejects unsuccessful recovery response", async () => {
    mockPaymentResponse(() => ({
        success: false,
        data: createPendingPaymentBooking()
    }));

    await assert.rejects(
        () => bookingApi.recoverLivePayment(
            createPendingPaymentBooking()
        )
    );
});

test("rejects missing recovery booking data", async () => {
    mockPaymentResponse(() => ({
        success: true,
        data: null
    }));

    await assert.rejects(
        () => bookingApi.recoverLivePayment(
            createPendingPaymentBooking()
        )
    );
});

test("rejects unexpected recovery HTTP status", async () => {
    mockPaymentResponse(
        () => createPaidBookingResponse(),
        201
    );

    await assert.rejects(
        () => bookingApi.recoverLivePayment(
            createPendingPaymentBooking()
        )
    );
});

test("accepts matching recovery seats in different order", async () => {
    mockPaymentResponse(() =>
        createPaidBookingResponse({
            seatIds: [secondResponseSeatId, seatId]
        })
    );

    const result = await bookingApi.recoverLivePayment(
        createPendingPaymentBooking({
            seatIds: [seatId, secondResponseSeatId]
        })
    );

    assert.equal(result.outcome, "confirmed");
});

test("accepts uppercase recovery response IDs", async () => {
    mockPaymentResponse(() =>
        createPaidBookingResponse({
            _id: bookingId.toUpperCase(),
            showtimeId: showtimeId.toUpperCase(),
            seatIds: [seatId.toUpperCase()]
        })
    );

    const result = await bookingApi.recoverLivePayment(
        createPendingPaymentBooking()
    );

    assert.equal(result.outcome, "confirmed");
});

for (const status of [401, 403, 404, 500]) {
    test(`propagates recovery API error ${status}`, async () => {
        const error = new Error("Recovery request failed");

        error.response = {
            status,
            data: {
                success: false,
                message: "Recovery request failed"
            }
        };

        api.defaults.adapter = async () => {
            throw error;
        };

        await assert.rejects(
            () => bookingApi.recoverLivePayment(
                createPendingPaymentBooking()
            ),
            (received) => {
                assert.equal(
                    received.response?.status,
                    status
                );

                return true;
            }
        );
    });
}

test("propagates recovery network errors", async () => {
    api.defaults.adapter = async () => {
        throw new Error("Network Error");
    };

    await assert.rejects(
        () => bookingApi.recoverLivePayment(
            createPendingPaymentBooking()
        ),
        /Network Error/
    );
});

test("does not mutate original booking during recovery", async () => {
    const pending = createPendingPaymentBooking();
    const original = structuredClone(pending);

    mockPaymentResponse(() =>
        createPaidBookingResponse()
    );

    await bookingApi.recoverLivePayment(pending);

    assert.deepEqual(pending, original);
});

function createLiveTicketCheckout(overrides = {}) {
    return {
        simulated: false,
        showtimeId,
        movie: {
            title: "Interstellar",
            language: "English",
            duration: 169
        },
        cinema: {
            name: "CineGo Colombo"
        },
        hall: {
            name: "Hall 01",
            screenType: "IMAX"
        },
        startTime: new Date(
            Date.now() + 3600000
        ).toISOString(),
        ticketPrice: 1500,
        selectedSeats: [
            {
                _id: seatId,
                row: "A",
                seatNumber: 1,
                seatType: "standard"
            }
        ],
        ...overrides
    };
}

function createLiveTicketResponse(
    checkout,
    overrides = {}
) {
    return {
        success: true,
        data: {
            bookingId,
            bookingReference: "CG-TEST-001",
            bookingStatus: "confirmed",
            paymentStatus: "paid",
            checkInStatus: "not_checked_in",
            checkedInAt: null,
            qrToken: "CINEGO.test.signature",
            movieTitle: checkout.movie.title,
            cinemaName: checkout.cinema.name,
            hallName: checkout.hall.name,
            startTime: checkout.startTime,
            seats: ["A1"],
            totalAmount: 1500,
            currency: "LKR",
            ...overrides
        }
    };
}

test("retrieves a confirmed live digital ticket", async () => {
    const checkout = createLiveTicketCheckout();
    const paid = createPaidBookingResponse().data;

    mockPaymentResponse(() =>
        createLiveTicketResponse(checkout)
    );

    const result = await bookingApi.getLiveBookingTicket(
        paid,
        checkout
    );

    assert.equal(result.bookingId, bookingId);
    assert.equal(result.bookingStatus, "confirmed");
    assert.equal(result.paymentStatus, "paid");
    assert.equal(result.simulated, false);
    assert.equal(result.paymentSimulated, true);
    assert.equal(result.totalAmount, 1500);
    assert.equal(result.currency, "LKR");
    assert.equal(result.movie.title, "Interstellar");
    assert.equal(result.selectedSeats.length, 1);
    assert.equal(result.qrToken, "CINEGO.test.signature");
});

test("uses authenticated ticket GET endpoint", async () => {
    const checkout = createLiveTicketCheckout();
    let calls = 0;

    mockPaymentResponse((config) => {
        calls++;

        assert.equal(config.method, "get");
        assert.equal(
            config.url,
            `/api/bookings/${bookingId}/ticket`
        );

        assert.equal(config.data, undefined);

        return createLiveTicketResponse(checkout);
    });

    await bookingApi.getLiveBookingTicket(
        createPaidBookingResponse().data,
        checkout
    );

    assert.equal(calls, 1);
});

test("forwards ticket request cancellation signal", async () => {
    const checkout = createLiveTicketCheckout();
    const controller = new AbortController();

    mockPaymentResponse((config) => {
        assert.equal(config.signal, controller.signal);

        return createLiveTicketResponse(checkout);
    });

    await bookingApi.getLiveBookingTicket(
        createPaidBookingResponse().data,
        checkout,
        { signal: controller.signal }
    );
});

const invalidTicketBookings = [
    {
        name: "missing booking",
        booking: null
    },
    {
        name: "invalid booking ID",
        overrides: { _id: "invalid" }
    },
    {
        name: "pending booking",
        overrides: { bookingStatus: "pending" }
    },
    {
        name: "cancelled booking",
        overrides: { bookingStatus: "cancelled" }
    },
    {
        name: "unpaid booking",
        overrides: { paymentStatus: "pending" }
    },
    {
        name: "refunded booking",
        overrides: { paymentStatus: "refunded" }
    },
    {
        name: "empty reference",
        overrides: { bookingReference: "" }
    },
    {
        name: "negative amount",
        overrides: { totalAmount: -1 }
    },
    {
        name: "invalid amount",
        overrides: { totalAmount: "1500" }
    },
    {
        name: "infinite amount",
        overrides: { totalAmount: Infinity }
    },
    {
        name: "mismatched showtime",
        overrides: {
            showtimeId: "507f1f77bcf86cd799439099"
        }
    },
    {
        name: "mismatched seats",
        overrides: {
            seatIds: [secondResponseSeatId]
        }
    }
];

for (const scenario of invalidTicketBookings) {
    test(
        `rejects ticket retrieval with ${scenario.name}`,
        async () => {
            const checkout = createLiveTicketCheckout();
            let calls = 0;

            mockPaymentResponse(() => {
                calls++;
                return createLiveTicketResponse(checkout);
            });

            const paid =
                scenario.booking === null
                    ? null
                    : createPaidBookingResponse(
                        scenario.overrides
                    ).data;

            await assert.rejects(
                () => bookingApi.getLiveBookingTicket(
                    paid,
                    checkout
                )
            );

            assert.equal(calls, 0);
        }
    );
}

test("rejects demo checkout for live ticket retrieval", async () => {
    let calls = 0;

    mockPaymentResponse(() => {
        calls++;
        return {};
    });

    await assert.rejects(
        () => bookingApi.getLiveBookingTicket(
            createPaidBookingResponse().data,
            createLiveTicketCheckout({
                simulated: true
            })
        )
    );

    assert.equal(calls, 0);
});

const invalidTicketResponses = [
    {
        name: "mismatched booking ID",
        overrides: {
            bookingId: "507f1f77bcf86cd799439099"
        }
    },
    {
        name: "missing booking ID",
        overrides: { bookingId: undefined }
    },
    {
        name: "mismatched reference",
        overrides: { bookingReference: "CG-WRONG" }
    },
    {
        name: "pending booking",
        overrides: { bookingStatus: "pending" }
    },
    {
        name: "cancelled booking",
        overrides: { bookingStatus: "cancelled" }
    },
    {
        name: "unpaid ticket",
        overrides: { paymentStatus: "pending" }
    },
    {
        name: "refunded ticket",
        overrides: { paymentStatus: "refunded" }
    },
    {
        name: "incorrect amount",
        overrides: { totalAmount: 1 }
    },
    {
        name: "incorrect currency",
        overrides: { currency: "USD" }
    },
    {
        name: "missing QR token",
        overrides: { qrToken: undefined }
    },
    {
        name: "empty QR token",
        overrides: { qrToken: "" }
    },
    {
        name: "missing seats",
        overrides: { seats: undefined }
    },
    {
        name: "incorrect seat",
        overrides: { seats: ["B1"] }
    },
    {
        name: "additional seats",
        overrides: { seats: ["A1", "A2"] }
    },
    {
        name: "duplicate seats",
        overrides: { seats: ["A1", "A1"] }
    },
    {
        name: "incorrect movie",
        overrides: { movieTitle: "Wrong Movie" }
    },
    {
        name: "incorrect cinema",
        overrides: { cinemaName: "Wrong Cinema" }
    },
    {
        name: "incorrect hall",
        overrides: { hallName: "Wrong Hall" }
    },
    {
        name: "invalid start time",
        overrides: { startTime: "invalid" }
    },
    {
        name: "mismatched start time",
        overrides: {
            startTime: "2035-01-01T12:00:00.000Z"
        }
    }
];

for (const scenario of invalidTicketResponses) {
    test(
        `rejects live ticket response with ${scenario.name}`,
        async () => {
            const checkout = createLiveTicketCheckout();

            mockPaymentResponse(() =>
                createLiveTicketResponse(
                    checkout,
                    scenario.overrides
                )
            );

            await assert.rejects(
                () => bookingApi.getLiveBookingTicket(
                    createPaidBookingResponse().data,
                    checkout
                )
            );
        }
    );
}

test("rejects unsuccessful ticket response", async () => {
    const checkout = createLiveTicketCheckout();

    mockPaymentResponse(() => ({
        ...createLiveTicketResponse(checkout),
        success: false
    }));

    await assert.rejects(
        () => bookingApi.getLiveBookingTicket(
            createPaidBookingResponse().data,
            checkout
        )
    );
});

test("rejects missing ticket response data", async () => {
    mockPaymentResponse(() => ({
        success: true,
        data: null
    }));

    await assert.rejects(
        () => bookingApi.getLiveBookingTicket(
            createPaidBookingResponse().data,
            createLiveTicketCheckout()
        )
    );
});

test("rejects unexpected ticket HTTP status", async () => {
    const checkout = createLiveTicketCheckout();

    mockPaymentResponse(
        () => createLiveTicketResponse(checkout),
        201
    );

    await assert.rejects(
        () => bookingApi.getLiveBookingTicket(
            createPaidBookingResponse().data,
            checkout
        )
    );
});

test("preserves ticket check-in details", async () => {
    const checkout = createLiveTicketCheckout();
    const checkedInAt = new Date().toISOString();

    mockPaymentResponse(() =>
        createLiveTicketResponse(checkout, {
            checkInStatus: "checked_in",
            checkedInAt
        })
    );

    const result = await bookingApi.getLiveBookingTicket(
        createPaidBookingResponse().data,
        checkout
    );

    assert.equal(result.checkInStatus, "checked_in");
    assert.equal(result.checkedInAt, checkedInAt);
});

test("accepts ticket seats in different order", async () => {
    const checkout = createLiveTicketCheckout({
        selectedSeats: [
            {
                _id: seatId,
                row: "A",
                seatNumber: 1,
                seatType: "standard"
            },
            {
                _id: secondResponseSeatId,
                row: "A",
                seatNumber: 2,
                seatType: "standard"
            }
        ]
    });

    const paid = createPaidBookingResponse({
        seatIds: [seatId, secondResponseSeatId],
        totalAmount: 3000
    }).data;

    mockPaymentResponse(() =>
        createLiveTicketResponse(checkout, {
            seats: ["A2", "A1"],
            totalAmount: 3000
        })
    );

    const result = await bookingApi.getLiveBookingTicket(
        paid,
        checkout
    );

    assert.equal(result.seatCount, 2);
    assert.equal(result.ticketPrice, 1500);
    assert.equal(result.totalAmount, 3000);
});

for (const status of [401, 403, 404, 500]) {
    test(`propagates ticket API error ${status}`, async () => {
        const error = new Error("Ticket request failed");

        error.response = {
            status,
            data: {
                success: false,
                message: "Ticket request failed"
            }
        };

        api.defaults.adapter = async () => {
            throw error;
        };

        await assert.rejects(
            () => bookingApi.getLiveBookingTicket(
                createPaidBookingResponse().data,
                createLiveTicketCheckout()
            ),
            received => {
                assert.equal(
                    received.response?.status,
                    status
                );

                return true;
            }
        );
    });
}

test("propagates ticket network failures", async () => {
    api.defaults.adapter = async () => {
        throw new Error("Network Error");
    };

    await assert.rejects(
        () => bookingApi.getLiveBookingTicket(
            createPaidBookingResponse().data,
            createLiveTicketCheckout()
        ),
        /Network Error/
    );
});

test("does not mutate booking or checkout during ticket retrieval", async () => {
    const checkout = createLiveTicketCheckout();
    const paid = createPaidBookingResponse().data;

    const originalCheckout = structuredClone(checkout);
    const originalPaid = structuredClone(paid);

    mockPaymentResponse(() =>
        createLiveTicketResponse(checkout)
    );

    await bookingApi.getLiveBookingTicket(
        paid,
        checkout
    );

    assert.deepEqual(checkout, originalCheckout);
    assert.deepEqual(paid, originalPaid);
});