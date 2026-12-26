import test from "node:test";
import assert from "node:assert/strict";

import {
    combineCheckoutData
} from "../../src/modules/bookings/utils/checkoutData.js";

const SHOWTIME_ID = "675000000000000000000001";
const HALL_ID = "675000000000000000000002";

function createShowtime() {
    return {
        showtimeId: SHOWTIME_ID,

        movie: {
            _id: "675000000000000000000003",
            title: "Interstellar",
            language: "English",
            duration: 169
        },

        cinema: {
            _id: "675000000000000000000004",
            name: "CineGo Colombo"
        },

        hall: {
            _id: HALL_ID,
            name: "Hall 01",
            screenType: "IMAX"
        },

        startTime: "2027-01-02T10:00:00Z",
        ticketPrice: 1500,
        simulated: false
    };
}

function createSeats() {
    return {
        showtimeId: SHOWTIME_ID,
        hallId: HALL_ID,

        selectedSeats: [
            {
                _id: "675000000000000000000005",
                row: "A",
                seatNumber: 1,
                seatType: "standard"
            },
            {
                _id: "675000000000000000000006",
                row: "A",
                seatNumber: 2,
                seatType: "standard"
            }
        ]
    };
}

test("combines valid checkout data", () => {
    const result = combineCheckoutData(
        createShowtime(),
        createSeats()
    );

    assert.equal(result.showtimeId, SHOWTIME_ID);
    assert.equal(result.selectedSeats.length, 2);
    assert.equal(result.ticketPrice, 1500);
});

test("preserves movie details", () => {
    const result = combineCheckoutData(
        createShowtime(),
        createSeats()
    );

    assert.equal(result.movie.title, "Interstellar");
    assert.equal(result.movie.duration, 169);
});

test("preserves cinema and hall details", () => {
    const result = combineCheckoutData(
        createShowtime(),
        createSeats()
    );

    assert.equal(result.cinema.name, "CineGo Colombo");
    assert.equal(result.hall._id, HALL_ID);
});

test("preserves selected seat details", () => {
    const result = combineCheckoutData(
        createShowtime(),
        createSeats()
    );

    assert.equal(result.selectedSeats[0].row, "A");
    assert.equal(result.selectedSeats[0].seatNumber, 1);
    assert.equal(result.selectedSeats[1].seatNumber, 2);
});

test("marks live checkout as non-simulated", () => {
    const showtime = createShowtime();
    showtime.simulated = true;

    const result = combineCheckoutData(
        showtime,
        createSeats()
    );

    assert.equal(result.simulated, false);
});

test("rejects missing showtime data", () => {
    assert.throws(
        () => combineCheckoutData(null, createSeats()),
        /Missing checkout details/
    );
});

test("rejects missing seat data", () => {
    assert.throws(
        () => combineCheckoutData(createShowtime(), null),
        /Missing checkout details/
    );
});

test("rejects mismatched showtime IDs", () => {
    const seats = createSeats();
    seats.showtimeId = "675000000000000000000099";

    assert.throws(
        () => combineCheckoutData(createShowtime(), seats),
        /Checkout showtime mismatch/
    );
});

test("rejects mismatched cinema halls", () => {
    const seats = createSeats();
    seats.hallId = "675000000000000000000099";

    assert.throws(
        () => combineCheckoutData(createShowtime(), seats),
        /Checkout cinema hall mismatch/
    );
});

test("rejects empty selected seats", () => {
    const seats = createSeats();
    seats.selectedSeats = [];

    assert.throws(
        () => combineCheckoutData(createShowtime(), seats)
    );
});

test("rejects duplicate selected seats", () => {
    const seats = createSeats();

    seats.selectedSeats.push({
        ...seats.selectedSeats[0]
    });

    assert.throws(
        () => combineCheckoutData(createShowtime(), seats)
    );
});

test("rejects invalid ticket price", () => {
    const showtime = createShowtime();
    showtime.ticketPrice = -100;

    assert.throws(
        () => combineCheckoutData(showtime, createSeats())
    );
});

test("uses showtime price instead of seat-supplied price", () => {
    const seats = createSeats();
    seats.ticketPrice = 1;

    const result = combineCheckoutData(
        createShowtime(),
        seats
    );

    assert.equal(result.ticketPrice, 1500);
});

test("does not mutate original checkout data", () => {
    const showtime = createShowtime();
    const seats = createSeats();

    const originalShowtime = structuredClone(showtime);
    const originalSeats = structuredClone(seats);

    combineCheckoutData(showtime, seats);

    assert.deepEqual(showtime, originalShowtime);
    assert.deepEqual(seats, originalSeats);
});