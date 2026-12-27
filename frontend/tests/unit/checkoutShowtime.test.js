import test from "node:test";
import assert from "node:assert/strict";

import {
    resolveCheckoutShowtime
} from "../../src/modules/bookings/utils/checkoutShowtime.js";

const SHOWTIME_ID = "675000000000000000000001";
const MOVIE_ID = "675000000000000000000002";
const HALL_ID = "675000000000000000000003";
const CINEMA_ID = "675000000000000000000004";

const NOW = Date.parse("2027-01-01T10:00:00Z");

function createResponse() {
    return {
        success: true,
        data: {
            _id: SHOWTIME_ID,
            status: "scheduled",
            startTime: "2027-01-02T10:00:00Z",
            ticketPrice: 1500,

            movieId: {
                _id: MOVIE_ID,
                title: "Interstellar",
                duration: 169,
                language: "English",
                status: "active"
            },

            hallId: {
                _id: HALL_ID,
                name: "Hall 01",
                screenType: "IMAX",

                cinemaId: {
                    _id: CINEMA_ID,
                    name: "CineGo Colombo",
                    location: "Colombo",
                    address: "Colombo, Sri Lanka"
                }
            }
        }
    };
}

function resolve(response = createResponse()) {
    return resolveCheckoutShowtime(
        SHOWTIME_ID,
        response,
        NOW
    );
}

test("resolves valid showtime details", () => {
    const result = resolve();

    assert.equal(result.showtimeId, SHOWTIME_ID);
    assert.equal(result.ticketPrice, 1500);
    assert.equal(result.simulated, false);
});

test("maps movie details correctly", () => {
    const result = resolve();

    assert.equal(result.movie._id, MOVIE_ID);
    assert.equal(result.movie.title, "Interstellar");
    assert.equal(result.movie.duration, 169);
    assert.equal(result.movie.language, "English");
});

test("maps cinema details correctly", () => {
    const result = resolve();

    assert.equal(result.cinema._id, CINEMA_ID);
    assert.equal(result.cinema.name, "CineGo Colombo");
    assert.equal(result.cinema.location, "Colombo");
});

test("maps hall details correctly", () => {
    const result = resolve();

    assert.equal(result.hall._id, HALL_ID);
    assert.equal(result.hall.name, "Hall 01");
    assert.equal(result.hall.screenType, "IMAX");
});

test("rejects invalid showtime ID", () => {
    assert.throws(
        () => resolveCheckoutShowtime(
            "invalid",
            createResponse(),
            NOW
        ),
        /Invalid showtime ID/
    );
});

test("rejects missing response", () => {
    assert.throws(
        () => resolve(null),
        /Invalid showtime response/
    );
});

test("rejects unsuccessful response", () => {
    const response = createResponse();
    response.success = false;

    assert.throws(
        () => resolve(response),
        /Invalid showtime response/
    );
});

test("rejects missing showtime data", () => {
    const response = createResponse();
    response.data = null;

    assert.throws(
        () => resolve(response),
        /Invalid showtime response/
    );
});

test("rejects mismatched showtime ID", () => {
    const response = createResponse();
    response.data._id = MOVIE_ID;

    assert.throws(
        () => resolve(response),
        /Showtime ID mismatch/
    );
});

test("rejects cancelled showtime", () => {
    const response = createResponse();
    response.data.status = "cancelled";

    assert.throws(
        () => resolve(response),
        /no longer available/
    );
});

test("rejects completed showtime", () => {
    const response = createResponse();
    response.data.status = "completed";

    assert.throws(
        () => resolve(response),
        /no longer available/
    );
});

test("rejects past showtime", () => {
    const response = createResponse();
    response.data.startTime = "2026-12-31T10:00:00Z";

    assert.throws(
        () => resolve(response),
        /no longer available/
    );
});

test("rejects exact showtime start boundary", () => {
    const response = createResponse();
    response.data.startTime = new Date(NOW).toISOString();

    assert.throws(
        () => resolve(response),
        /no longer available/
    );
});

test("rejects invalid showtime date", () => {
    const response = createResponse();
    response.data.startTime = "invalid";

    assert.throws(
        () => resolve(response),
        /Invalid showtime date/
    );
});

test("rejects negative ticket price", () => {
    const response = createResponse();
    response.data.ticketPrice = -100;

    assert.throws(
        () => resolve(response),
        /Invalid ticket price/
    );
});

test("rejects string ticket price", () => {
    const response = createResponse();
    response.data.ticketPrice = "1500";

    assert.throws(
        () => resolve(response),
        /Invalid ticket price/
    );
});

test("rejects infinite ticket price", () => {
    const response = createResponse();
    response.data.ticketPrice = Infinity;

    assert.throws(
        () => resolve(response),
        /Invalid ticket price/
    );
});

test("accepts zero ticket price", () => {
    const response = createResponse();
    response.data.ticketPrice = 0;

    assert.equal(resolve(response).ticketPrice, 0);
});

test("rejects missing movie", () => {
    const response = createResponse();
    response.data.movieId = null;

    assert.throws(
        () => resolve(response),
        /Invalid movie details/
    );
});

test("rejects inactive movie", () => {
    const response = createResponse();
    response.data.movieId.status = "inactive";

    assert.throws(
        () => resolve(response),
        /movie is unavailable/
    );
});

test("rejects invalid movie duration", () => {
    const response = createResponse();
    response.data.movieId.duration = 0;

    assert.throws(
        () => resolve(response),
        /Invalid movie details/
    );
});

test("rejects blank movie title", () => {
    const response = createResponse();
    response.data.movieId.title = " ";

    assert.throws(
        () => resolve(response),
        /Invalid movie details/
    );
});

test("rejects missing hall", () => {
    const response = createResponse();
    response.data.hallId = null;

    assert.throws(
        () => resolve(response),
        /Invalid cinema hall details/
    );
});

test("rejects missing cinema", () => {
    const response = createResponse();
    response.data.hallId.cinemaId = null;

    assert.throws(
        () => resolve(response),
        /Invalid cinema details/
    );
});

test("rejects blank cinema name", () => {
    const response = createResponse();
    response.data.hallId.cinemaId.name = "";

    assert.throws(
        () => resolve(response),
        /Invalid cinema details/
    );
});

test("excludes unnecessary response fields", () => {
    const response = createResponse();
    response.data.userId = "untrusted";
    response.data.totalAmount = 1;

    const result = resolve(response);

    assert.equal(result.userId, undefined);
    assert.equal(result.totalAmount, undefined);
});

test("does not mutate original response", () => {
    const response = createResponse();
    const original = structuredClone(response);

    resolve(response);

    assert.deepEqual(response, original);
});