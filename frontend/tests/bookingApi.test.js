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