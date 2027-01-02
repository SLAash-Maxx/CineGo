import { test } from "node:test";
import assert from "node:assert/strict";

import {
    canCancelBooking,
    cancelDemoBooking
} from "../../src/modules/bookings/utils/bookingCancellation.js";

const now = Date.parse("2026-12-22T10:00:00Z");

function createBooking(overrides = {}) {
    return {
        _id: "booking-001",
        simulated: true,
        bookingStatus: "confirmed",
        paymentStatus: "paid",
        startTime: "2026-12-24T10:00:00Z",
        ...overrides
    };
}

test("allows cancellation of upcoming confirmed booking", () => {
    assert.equal(
        canCancelBooking(createBooking(), now),
        true
    );
});

test("allows cancellation of upcoming pending booking", () => {
    const booking = createBooking({
        bookingStatus: "pending",
        paymentStatus: "pending"
    });

    assert.equal(canCancelBooking(booking, now), true);
});

test("rejects already cancelled booking", () => {
    const booking = createBooking({
        bookingStatus: "cancelled"
    });

    assert.equal(canCancelBooking(booking, now), false);
});

test("rejects past showtime booking", () => {
    const booking = createBooking({
        startTime: "2026-12-21T10:00:00Z"
    });

    assert.equal(canCancelBooking(booking, now), false);
});

test("rejects cancellation at showtime start", () => {
    const booking = createBooking({
        startTime: new Date(now).toISOString()
    });

    assert.equal(canCancelBooking(booking, now), false);
});

test("rejects invalid showtime date", () => {
    const booking = createBooking({
        startTime: "invalid-date"
    });

    assert.equal(canCancelBooking(booking, now), false);
});

test("rejects missing booking", () => {
    assert.equal(canCancelBooking(null, now), false);
});

test("rejects unsupported booking status", () => {
    const booking = createBooking({
        bookingStatus: "unknown"
    });

    assert.equal(canCancelBooking(booking, now), false);
});

test("cancels confirmed booking and marks payment refunded", () => {
    const result = cancelDemoBooking(createBooking(), now);

    assert.equal(result.bookingStatus, "cancelled");
    assert.equal(result.paymentStatus, "refunded");
});

test("preserves pending payment status after cancellation", () => {
    const booking = createBooking({
        bookingStatus: "pending",
        paymentStatus: "pending"
    });

    const result = cancelDemoBooking(booking, now);

    assert.equal(result.bookingStatus, "cancelled");
    assert.equal(result.paymentStatus, "pending");
});

test("records cancellation timestamp", () => {
    const result = cancelDemoBooking(createBooking(), now);

    assert.equal(
        result.cancelledAt,
        new Date(now).toISOString()
    );
});

test("does not mutate original booking", () => {
    const booking = createBooking();
    const original = structuredClone(booking);

    cancelDemoBooking(booking, now);

    assert.deepEqual(booking, original);
});

test("rejects cancellation of non-demo booking", () => {
    const booking = createBooking({
        simulated: false
    });

    assert.throws(
        () => cancelDemoBooking(booking, now),
        /Only demo bookings/
    );
});

test("rejects repeated cancellation", () => {
    const cancelled = cancelDemoBooking(
        createBooking(),
        now
    );

    assert.throws(
        () => cancelDemoBooking(cancelled, now),
        /This booking cannot be cancelled/
    );
});

test("rejects cancellation of expired booking", () => {
    const booking = createBooking({
        startTime: "2026-12-20T10:00:00Z"
    });

    assert.throws(
        () => cancelDemoBooking(booking, now),
        /This booking cannot be cancelled/
    );
});

test("rejects cancellation of checked-in customer booking", () => {
    const booking = createBooking({
        simulated: false,
        checkInStatus: "checked_in"
    });

    assert.equal(canCancelBooking(booking, now), false);
});

test("allows cancellation of live booking not checked in", () => {
    const booking = createBooking({
        simulated: false,
        checkInStatus: "not_checked_in"
    });

    assert.equal(canCancelBooking(booking, now), true);
});

test("rejects demo cancellation after check-in", () => {
    const booking = createBooking({
        checkInStatus: "checked_in"
    });

    assert.throws(
        () => cancelDemoBooking(booking, now),
        /This booking cannot be cancelled/
    );
});