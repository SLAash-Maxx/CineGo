import test from "node:test";
import assert from "node:assert/strict";

import {
    getSeatExpiryFeedback
} from "../src/modules/seats/utils/seatExpiryFeedback.js";

import {
    getRemainingSeconds,
    validateHoldResponse
} from "../src/modules/seats/utils/seatHoldTimer.js";

import {
    buildSeatCheckoutState
} from "../src/modules/seats/utils/seatCheckout.js";

test("normal feedback above one minute", () => {
    assert.equal(getSeatExpiryFeedback(61).level, "normal");
});

test("normal feedback has no warning", () => {
    assert.equal(getSeatExpiryFeedback(300).message, "");
});

test("one minute warning boundary", () => {
    assert.equal(getSeatExpiryFeedback(60).level, "warning");
});

test("sixteen seconds remains warning", () => {
    assert.equal(getSeatExpiryFeedback(16).level, "warning");
});

test("fifteen seconds triggers urgent warning", () => {
    assert.equal(getSeatExpiryFeedback(15).level, "urgent");
});

test("last second triggers urgent warning", () => {
    assert.equal(getSeatExpiryFeedback(1).level, "urgent");
});

test("zero seconds means expired", () => {
    assert.equal(getSeatExpiryFeedback(0).level, "expired");
});

test("negative remaining time rejected", () => {
    assert.throws(() => getSeatExpiryFeedback(-1));
});

test("invalid remaining time rejected", () => {
    assert.throws(() => getSeatExpiryFeedback(NaN));
});

test("fractional remaining time rejected", () => {
    assert.throws(() => getSeatExpiryFeedback(1.5));
});

const showtimeId = "a".repeat(24);
const seatIds = ["b".repeat(24), "c".repeat(24)];

const expiresAt = new Date(300000).toISOString();

const hold = validateHoldResponse(
    {
        success: true,
        data: {
            showtimeId,
            seatIds,
            expiresAt
        }
    },
    showtimeId,
    seatIds,
    0
);

test("validated hold prepares checkout data", () => {
    assert.deepEqual(
        buildSeatCheckoutState(showtimeId, hold, 200000),
        { showtimeId, seatIds }
    );
});

test("checkout allowed immediately before expiry", () => {
    assert.deepEqual(
        buildSeatCheckoutState(showtimeId, hold, 299999),
        { showtimeId, seatIds }
    );
});

test("checkout blocked at expiry", () => {
    assert.throws(
        () => buildSeatCheckoutState(showtimeId, hold, 300000),
        /expired/
    );
});

test("elapsed background time is reflected in countdown", () => {
    assert.equal(
        getRemainingSeconds(expiresAt, 285000),
        15
    );

    assert.equal(
        getRemainingSeconds(expiresAt, 310000),
        0
    );
});
