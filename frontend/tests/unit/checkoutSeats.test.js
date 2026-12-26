
import test from "node:test";
import assert from "node:assert/strict";

import {
    resolveCheckoutSeats
} from "../../src/modules/bookings/utils/checkoutSeats.js";

const showtimeId = "507f1f77bcf86cd799439011";
const seatId = "507f1f77bcf86cd799439012";
const hallId = "507f1f77bcf86cd799439013";
const secondSeatId = "507f1f77bcf86cd799439014";

const selection = {
    showtimeId,
    seatIds: [seatId, secondSeatId]
};

function createResponse() {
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
            },
            {
                _id: secondSeatId,
                row: "A",
                seatNumber: 2,
                seatType: "standard",
                status: "active",
                availability: "held"
            }
        ]
    };
}

test("resolves valid selected seats", () => {
    const result = resolveCheckoutSeats(
        selection,
        createResponse()
    );

    assert.equal(result.showtimeId, showtimeId);
    assert.equal(result.hallId, hallId);
    assert.equal(result.selectedSeats.length, 2);
    assert.equal(result.selectedSeats[0].row, "A");
    assert.equal(result.selectedSeats[0].seatNumber, 1);
});

test("rejects missing API response", () => {
    assert.throws(
        () => resolveCheckoutSeats(selection, null),
        /Invalid seat availability response/
    );
});

test("rejects unsuccessful API response", () => {
    const response = createResponse();
    response.success = false;

    assert.throws(
        () => resolveCheckoutSeats(selection, response),
        /Invalid seat availability response/
    );
});

test("rejects invalid response data", () => {
    const response = createResponse();
    response.data = {};

    assert.throws(
        () => resolveCheckoutSeats(selection, response),
        /Invalid seat availability response/
    );
});

test("rejects mismatched showtime", () => {
    const response = createResponse();
    response.showtimeId = hallId;

    assert.throws(
        () => resolveCheckoutSeats(selection, response),
        /showtime mismatch/
    );
});

test("rejects invalid hall ID", () => {
    const response = createResponse();
    response.hallId = "invalid";

    assert.throws(
        () => resolveCheckoutSeats(selection, response),
        /Invalid cinema hall/
    );
});

test("rejects missing selected seats", () => {
    const response = createResponse();
    response.data.pop();

    assert.throws(
        () => resolveCheckoutSeats(selection, response),
        /selected seats were not found/
    );
});

test("rejects duplicate seat records", () => {
    const response = createResponse();
    response.data.push({ ...response.data[0] });

    assert.throws(
        () => resolveCheckoutSeats(selection, response),
        /selected seats were not found/
    );
});

test("rejects inactive seats", () => {
    const response = createResponse();
    response.data[0].status = "unavailable";

    assert.throws(
        () => resolveCheckoutSeats(selection, response),
        /Seat reservation is no longer available/
    );
});

test("rejects already booked seats", () => {
    const response = createResponse();
    response.data[0].availability = "booked";

    assert.throws(
        () => resolveCheckoutSeats(selection, response),
        /Seat reservation is no longer available/
    );
});

test("rejects seats that are no longer held", () => {
    const response = createResponse();
    response.data[0].availability = "available";

    assert.throws(
        () => resolveCheckoutSeats(selection, response),
        /Seat reservation is no longer available/
    );
});

test("rejects unavailable seats", () => {
    const response = createResponse();
    response.data[0].availability = "unavailable";

    assert.throws(
        () => resolveCheckoutSeats(selection, response),
        /Seat reservation is no longer available/
    );
});

test("rejects invalid seat row", () => {
    const response = createResponse();
    response.data[0].row = "";

    assert.throws(
        () => resolveCheckoutSeats(selection, response),
        /Invalid selected seat details/
    );
});

test("rejects invalid seat number", () => {
    const response = createResponse();
    response.data[0].seatNumber = 0;

    assert.throws(
        () => resolveCheckoutSeats(selection, response),
        /Invalid selected seat details/
    );
});

test("rejects fractional seat number", () => {
    const response = createResponse();
    response.data[0].seatNumber = 1.5;

    assert.throws(
        () => resolveCheckoutSeats(selection, response),
        /Invalid selected seat details/
    );
});

test("normalizes uppercase response IDs", () => {
    const response = createResponse();

    response.showtimeId = showtimeId.toUpperCase();
    response.hallId = hallId.toUpperCase();
    response.data[0]._id = seatId.toUpperCase();

    const result = resolveCheckoutSeats(
        selection,
        response
    );

    assert.equal(result.showtimeId, showtimeId);
    assert.equal(result.hallId, hallId);
    assert.equal(result.selectedSeats[0]._id, seatId);
});

test("ignores unselected seats", () => {
    const response = createResponse();

    response.data.push({
        _id: "507f1f77bcf86cd799439015",
        row: "B",
        seatNumber: 1,
        status: "active",
        availability: "available"
    });

    const result = resolveCheckoutSeats(
        selection,
        response
    );

    assert.equal(result.selectedSeats.length, 2);
});

test("excludes unnecessary API fields", () => {
    const response = createResponse();

    response.data[0].userId = "private-user";
    response.data[0].ticketPrice = 1;

    const result = resolveCheckoutSeats(
        selection,
        response
    );

    assert.deepEqual(result.selectedSeats[0], {
        _id: seatId,
        row: "A",
        seatNumber: 1,
        seatType: "standard"
    });
});

test("does not mutate API response", () => {
    const response = createResponse();
    const original = structuredClone(response);

    resolveCheckoutSeats(selection, response);

    assert.deepEqual(response, original);
});

test("rejects duplicate checkout selection", () => {
    assert.throws(
        () => resolveCheckoutSeats(
            {
                showtimeId,
                seatIds: [seatId, seatId]
            },
            createResponse()
        ),
        /Duplicate selected seats/
    );
});
