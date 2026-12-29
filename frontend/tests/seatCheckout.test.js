import test from "node:test";
import assert from "node:assert/strict";

import {
    buildSeatCheckoutState
} from "../src/modules/seats/utils/seatCheckout.js";

const showtimeId = "65f400000000000000000401";

const seatIds = [
    "65f500000000000000000501",
    "65f500000000000000000502"
];

const now = Date.parse("2026-12-22T10:00:00Z");

function createHold(overrides = {}) {
    return {
        showtimeId,
        seatIds: [...seatIds],
        totalSeats: 2,
        expiresAt: "2026-12-22T10:05:00Z",
        ...overrides
    };
}

test("creates valid checkout state", () => {
    const result = buildSeatCheckoutState(
        showtimeId,
        createHold(),
        now
    );

    assert.deepEqual(result, {
        showtimeId,
        seatIds
    });
});

test("rejects missing hold", () => {
    assert.throws(
        () => buildSeatCheckoutState(showtimeId, null, now),
        /active seat hold/
    );
});

test("rejects invalid showtime ID", () => {
    assert.throws(
        () => buildSeatCheckoutState("invalid", createHold(), now),
        /Invalid showtime/
    );
});

test("rejects another showtime reservation", () => {
    assert.throws(
        () => buildSeatCheckoutState(
            showtimeId,
            createHold({
                showtimeId: "65f400000000000000000402"
            }),
            now
        ),
        /another showtime/
    );
});

test("rejects empty seat list", () => {
    assert.throws(
        () => buildSeatCheckoutState(
            showtimeId,
            createHold({ seatIds: [] }),
            now
        ),
        /No reserved seats/
    );
});

test("rejects invalid seat IDs", () => {
    assert.throws(
        () => buildSeatCheckoutState(
            showtimeId,
            createHold({ seatIds: ["invalid"] }),
            now
        ),
        /Invalid reserved seat/
    );
});

test("rejects duplicate seats", () => {
    assert.throws(
        () => buildSeatCheckoutState(
            showtimeId,
            createHold({
                seatIds: [seatIds[0], seatIds[0]]
            }),
            now
        ),
        /Duplicate/
    );
});

test("rejects incorrect seat count", () => {
    assert.throws(
        () => buildSeatCheckoutState(
            showtimeId,
            createHold({ totalSeats: 3 }),
            now
        ),
        /count mismatch/
    );
});

test("rejects expired hold", () => {
    assert.throws(
        () => buildSeatCheckoutState(
            showtimeId,
            createHold(),
            now + 301000
        ),
        /expired/
    );
});

test("rejects exact expiry boundary", () => {
    assert.throws(
        () => buildSeatCheckoutState(
            showtimeId,
            createHold(),
            now + 300000
        ),
        /expired/
    );
});

test("rejects invalid expiry date", () => {
    assert.throws(
        () => buildSeatCheckoutState(
            showtimeId,
            createHold({ expiresAt: "invalid" }),
            now
        ),
        /Invalid reservation expiry/
    );
});

test("does not mutate original seat IDs", () => {
    const hold = createHold();

    const result = buildSeatCheckoutState(
        showtimeId,
        hold,
        now
    );

    result.seatIds.pop();

    assert.equal(hold.seatIds.length, 2);
});

test("excludes client pricing and authentication data", () => {
    const result = buildSeatCheckoutState(
        showtimeId,
        createHold({
            ticketPrice: 1,
            totalAmount: 2,
            token: "test-only"
        }),
        now
    );

    assert.deepEqual(
        Object.keys(result).sort(),
        ["seatIds", "showtimeId"]
    );
});
