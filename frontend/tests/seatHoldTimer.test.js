import { test } from "node:test";
import assert from "node:assert/strict";

import {
    getRemainingSeconds,
    formatHoldCountdown,
    isHoldExpired,
    validateHoldResponse
} from "../src/modules/seats/utils/seatHoldTimer.js";

const now = Date.parse("2026-12-22T10:00:00Z");

const expiresAt = "2026-12-22T10:05:00Z";

const showtimeId = "65f400000000000000000401";

const seatIds = [
    "6b290effba5b641c541debf1",
    "6b290effba5b641c541debf2"
];

function createResponse() {
    return {
        success: true,
        data: {
            showtimeId,
            seatIds: [...seatIds],
            expiresAt,
            totalSeats: 2
        }
    };
}

test("calculates five minute hold", () => {
    assert.equal(
        getRemainingSeconds(expiresAt, now),
        300
    );
});

test("calculates remaining seconds", () => {
    assert.equal(
        getRemainingSeconds(expiresAt, now + 60000),
        240
    );
});

test("returns zero for expired hold", () => {
    assert.equal(
        getRemainingSeconds(expiresAt, now + 400000),
        0
    );
});

test("rounds partial seconds upwards", () => {
    assert.equal(
        getRemainingSeconds(expiresAt, now + 299500),
        1
    );
});

test("rejects invalid expiry date", () => {
    assert.throws(() =>
        getRemainingSeconds("invalid", now)
    );
});

test("rejects missing expiry date", () => {
    assert.throws(() =>
        getRemainingSeconds(null, now)
    );
});

test("formats five minutes", () => {
    assert.equal(
        formatHoldCountdown(300),
        "05:00"
    );
});

test("formats single digit seconds", () => {
    assert.equal(
        formatHoldCountdown(9),
        "00:09"
    );
});

test("formats expired countdown", () => {
    assert.equal(
        formatHoldCountdown(0),
        "00:00"
    );
});

test("rejects negative countdown", () => {
    assert.throws(() =>
        formatHoldCountdown(-1)
    );
});

test("identifies active hold", () => {
    assert.equal(
        isHoldExpired(expiresAt, now),
        false
    );
});

test("identifies exact expiry boundary", () => {
    assert.equal(
        isHoldExpired(expiresAt, now + 300000),
        true
    );
});

test("accepts valid hold response", () => {
    const result = validateHoldResponse(
        createResponse(),
        showtimeId,
        seatIds,
        now
    );

    assert.equal(result.totalSeats, 2);

    assert.deepEqual(result.seatIds, seatIds);
});

test("rejects unsuccessful response", () => {
    assert.throws(() =>
        validateHoldResponse(
            { success: false },
            showtimeId,
            seatIds,
            now
        )
    );
});

test("rejects mismatched showtime", () => {
    const response = createResponse();

    response.data.showtimeId =
        "65f400000000000000000402";

    assert.throws(() =>
        validateHoldResponse(
            response,
            showtimeId,
            seatIds,
            now
        )
    );
});

test("rejects mismatched seat IDs", () => {
    const response = createResponse();

    response.data.seatIds[0] =
        "6b290effba5b641c541debf3";

    assert.throws(() =>
        validateHoldResponse(
            response,
            showtimeId,
            seatIds,
            now
        )
    );
});

test("rejects duplicate held seats", () => {
    const response = createResponse();

    response.data.seatIds = [
        seatIds[0],
        seatIds[0]
    ];

    assert.throws(() =>
        validateHoldResponse(
            response,
            showtimeId,
            seatIds,
            now
        )
    );
});

test("rejects expired hold response", () => {
    assert.throws(() =>
        validateHoldResponse(
            createResponse(),
            showtimeId,
            seatIds,
            now + 300000
        )
    );
});

test("accepts shorter server expiry", () => {
    const response = createResponse();

    response.data.expiresAt =
        "2026-12-22T10:01:00Z";

    const result = validateHoldResponse(
        response,
        showtimeId,
        seatIds,
        now
    );

    assert.equal(
        getRemainingSeconds(result.expiresAt, now),
        60
    );
});