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