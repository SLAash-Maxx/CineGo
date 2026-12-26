
import test from "node:test";
import assert from "node:assert/strict";

import {
    calculateBookingStatistics
} from "../../src/modules/bookings/utils/bookingStatistics.js";

const createBooking = (overrides = {}) => ({
    bookingStatus: "confirmed",
    paymentStatus: "paid",
    totalAmount: 1500,
    deletedAt: null,
    ...overrides
});

test("returns zero statistics for empty bookings", () => {
    assert.deepEqual(calculateBookingStatistics([]), {
        totalBookings: 0,
        confirmedBookings: 0,
        pendingBookings: 0,
        cancelledBookings: 0,
        totalRevenue: 0
    });
});

test("counts total bookings correctly", () => {
    const bookings = [
        createBooking(),
        createBooking(),
        createBooking()
    ];

    assert.equal(
        calculateBookingStatistics(bookings).totalBookings,
        3
    );
});

test("counts confirmed bookings", () => {
    const bookings = [
        createBooking(),
        createBooking({ bookingStatus: "pending" })
    ];

    assert.equal(
        calculateBookingStatistics(bookings).confirmedBookings,
        1
    );
});

test("counts pending bookings", () => {
    const bookings = [
        createBooking({
            bookingStatus: "pending",
            paymentStatus: "pending"
        })
    ];

    assert.equal(
        calculateBookingStatistics(bookings).pendingBookings,
        1
    );
});

test("counts cancelled bookings", () => {
    const bookings = [
        createBooking({
            bookingStatus: "cancelled",
            paymentStatus: "refunded"
        })
    ];

    assert.equal(
        calculateBookingStatistics(bookings).cancelledBookings,
        1
    );
});

test("calculates confirmed paid revenue", () => {
    const bookings = [
        createBooking({ totalAmount: 1500 }),
        createBooking({ totalAmount: 2500 })
    ];

    assert.equal(
        calculateBookingStatistics(bookings).totalRevenue,
        4000
    );
});

test("excludes pending payments from revenue", () => {
    const bookings = [
        createBooking({ paymentStatus: "pending" })
    ];

    assert.equal(
        calculateBookingStatistics(bookings).totalRevenue,
        0
    );
});

test("excludes refunded bookings from revenue", () => {
    const bookings = [
        createBooking({
            bookingStatus: "cancelled",
            paymentStatus: "refunded"
        })
    ];

    assert.equal(
        calculateBookingStatistics(bookings).totalRevenue,
        0
    );
});

test("excludes failed payments from revenue", () => {
    const bookings = [
        createBooking({ paymentStatus: "failed" })
    ];

    assert.equal(
        calculateBookingStatistics(bookings).totalRevenue,
        0
    );
});

test("excludes cancelled paid bookings from revenue", () => {
    const bookings = [
        createBooking({
            bookingStatus: "cancelled",
            paymentStatus: "paid"
        })
    ];

    assert.equal(
        calculateBookingStatistics(bookings).totalRevenue,
        0
    );
});

test("excludes soft deleted bookings", () => {
    const bookings = [
        createBooking(),
        createBooking({
            deletedAt: "2026-12-25T10:00:00Z"
        })
    ];

    const stats = calculateBookingStatistics(bookings);

    assert.equal(stats.totalBookings, 1);
    assert.equal(stats.confirmedBookings, 1);
    assert.equal(stats.totalRevenue, 1500);
});

test("rounds revenue to two decimal places", () => {
    const bookings = [
        createBooking({ totalAmount: 100.10 }),
        createBooking({ totalAmount: 200.20 })
    ];

    assert.equal(
        calculateBookingStatistics(bookings).totalRevenue,
        300.30
    );
});

test("rejects invalid booking collections", () => {
    for (const value of [null, {}, "invalid", 123]) {
        assert.throws(
            () => calculateBookingStatistics(value),
            /Invalid booking collection/
        );
    }
});

test("does not mutate original booking records", () => {
    const bookings = [
        createBooking(),
        createBooking({ bookingStatus: "pending" })
    ];

    const original = structuredClone(bookings);

    calculateBookingStatistics(bookings);

    assert.deepEqual(bookings, original);
});

test("returns correct statistics for mixed booking statuses", () => {
    const bookings = [
        createBooking({ totalAmount: 3000 }),
        createBooking({
            bookingStatus: "pending",
            paymentStatus: "pending",
            totalAmount: 1200
        }),
        createBooking({
            bookingStatus: "cancelled",
            paymentStatus: "refunded",
            totalAmount: 2000
        })
    ];

    assert.deepEqual(calculateBookingStatistics(bookings), {
        totalBookings: 3,
        confirmedBookings: 1,
        pendingBookings: 1,
        cancelledBookings: 1,
        totalRevenue: 3000
    });
});
