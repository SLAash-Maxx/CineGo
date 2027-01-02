import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
    getRemainingBookingSeconds,
    formatBookingCountdown,
    canResumeBookingPayment
} from "../../src/modules/bookings/utils/bookingExpiry.js";

const now = Date.parse("2027-01-02T10:00:00Z");

function createBooking(overrides = {}) {
    return {
        simulated: false,
        bookingStatus: "pending",
        paymentStatus: "pending",
        deletedAt: null,
        expiresAt: "2027-01-02T10:10:00Z",
        startTime: "2027-01-02T12:00:00Z",
        ...overrides
    };
}

describe("getRemainingBookingSeconds", () => {
    it("returns 600 seconds for a new booking", () => {
        assert.equal(
            getRemainingBookingSeconds(createBooking(), now),
            600
        );
    });

    it("reduces the countdown after one second", () => {
        assert.equal(
            getRemainingBookingSeconds(createBooking(), now + 1000),
            599
        );
    });

    it("rounds remaining milliseconds up", () => {
        assert.equal(
            getRemainingBookingSeconds(createBooking(), now + 500),
            600
        );
    });

    it("returns zero at the expiry deadline", () => {
        assert.equal(
            getRemainingBookingSeconds(createBooking(), now + 600000),
            0
        );
    });

    it("returns zero after expiry", () => {
        assert.equal(
            getRemainingBookingSeconds(createBooking(), now + 700000),
            0
        );
    });

    it("uses showtime when it occurs before expiry", () => {
        const booking = createBooking({
            startTime: "2027-01-02T10:05:00Z"
        });

        assert.equal(
            getRemainingBookingSeconds(booking, now),
            300
        );
    });

    it("returns zero after showtime starts", () => {
        const booking = createBooking({
            startTime: "2027-01-02T09:59:00Z"
        });

        assert.equal(
            getRemainingBookingSeconds(booking, now),
            0
        );
    });

    it("returns zero for confirmed bookings", () => {
        const booking = createBooking({
            bookingStatus: "confirmed"
        });

        assert.equal(
            getRemainingBookingSeconds(booking, now),
            0
        );
    });

    it("returns zero for cancelled bookings", () => {
        const booking = createBooking({
            bookingStatus: "cancelled"
        });

        assert.equal(
            getRemainingBookingSeconds(booking, now),
            0
        );
    });

    it("returns zero for paid bookings", () => {
        const booking = createBooking({
            paymentStatus: "paid"
        });

        assert.equal(
            getRemainingBookingSeconds(booking, now),
            0
        );
    });

    it("returns zero for failed payments", () => {
        const booking = createBooking({
            paymentStatus: "failed"
        });

        assert.equal(
            getRemainingBookingSeconds(booking, now),
            0
        );
    });

    it("returns zero for refunded payments", () => {
        const booking = createBooking({
            paymentStatus: "refunded"
        });

        assert.equal(
            getRemainingBookingSeconds(booking, now),
            0
        );
    });

    it("returns zero for deleted bookings", () => {
        const booking = createBooking({
            deletedAt: "2027-01-02T09:59:00Z"
        });

        assert.equal(
            getRemainingBookingSeconds(booking, now),
            0
        );
    });

    it("returns zero for simulated bookings", () => {
        const booking = createBooking({
            simulated: true
        });

        assert.equal(
            getRemainingBookingSeconds(booking, now),
            0
        );
    });

    it("returns zero when simulated flag is missing", () => {
        const booking = createBooking({
            simulated: undefined
        });

        assert.equal(
            getRemainingBookingSeconds(booking, now),
            0
        );
    });

    it("returns zero for invalid expiry dates", () => {
        const booking = createBooking({
            expiresAt: "invalid"
        });

        assert.equal(
            getRemainingBookingSeconds(booking, now),
            0
        );
    });

    it("returns zero for missing expiry dates", () => {
        const booking = createBooking({
            expiresAt: null
        });

        assert.equal(
            getRemainingBookingSeconds(booking, now),
            0
        );
    });

    it("returns zero for invalid showtime dates", () => {
        const booking = createBooking({
            startTime: "invalid"
        });

        assert.equal(
            getRemainingBookingSeconds(booking, now),
            0
        );
    });

    it("returns zero for invalid current time", () => {
        assert.equal(
            getRemainingBookingSeconds(createBooking(), NaN),
            0
        );
    });

    it("returns zero for missing booking", () => {
        assert.equal(
            getRemainingBookingSeconds(null, now),
            0
        );
    });
});

describe("formatBookingCountdown", () => {
    it("formats ten minutes", () => {
        assert.equal(formatBookingCountdown(600), "10:00");
    });

    it("formats nine minutes and fifty-nine seconds", () => {
        assert.equal(formatBookingCountdown(599), "09:59");
    });

    it("formats five minutes", () => {
        assert.equal(formatBookingCountdown(300), "05:00");
    });

    it("formats one minute", () => {
        assert.equal(formatBookingCountdown(60), "01:00");
    });

    it("formats single-digit seconds", () => {
        assert.equal(formatBookingCountdown(9), "00:09");
    });

    it("formats zero seconds", () => {
        assert.equal(formatBookingCountdown(0), "00:00");
    });

    it("handles negative values", () => {
        assert.equal(formatBookingCountdown(-10), "00:00");
    });

    it("handles invalid values", () => {
        assert.equal(formatBookingCountdown(NaN), "00:00");
    });

    it("handles infinite values", () => {
        assert.equal(formatBookingCountdown(Infinity), "00:00");
    });

    it("rounds fractional seconds down", () => {
        assert.equal(formatBookingCountdown(59.9), "00:59");
    });
});

describe("canResumeBookingPayment", () => {
    it("allows active pending bookings", () => {
        assert.equal(
            canResumeBookingPayment(createBooking(), now),
            true
        );
    });

    it("allows payment before the exact expiry deadline", () => {
        assert.equal(
            canResumeBookingPayment(
                createBooking(),
                now + 599999
            ),
            true
        );
    });

    it("rejects payment at the expiry deadline", () => {
        assert.equal(
            canResumeBookingPayment(
                createBooking(),
                now + 600000
            ),
            false
        );
    });

    it("rejects expired bookings", () => {
        assert.equal(
            canResumeBookingPayment(
                createBooking(),
                now + 700000
            ),
            false
        );
    });

    it("rejects confirmed bookings", () => {
        const booking = createBooking({
            bookingStatus: "confirmed",
            paymentStatus: "paid"
        });

        assert.equal(
            canResumeBookingPayment(booking, now),
            false
        );
    });

    it("rejects cancelled bookings", () => {
        const booking = createBooking({
            bookingStatus: "cancelled"
        });

        assert.equal(
            canResumeBookingPayment(booking, now),
            false
        );
    });

    it("rejects deleted bookings", () => {
        const booking = createBooking({
            deletedAt: "2027-01-02T09:59:00Z"
        });

        assert.equal(
            canResumeBookingPayment(booking, now),
            false
        );
    });

    it("rejects simulated bookings", () => {
        const booking = createBooking({
            simulated: true
        });

        assert.equal(
            canResumeBookingPayment(booking, now),
            false
        );
    });

    it("rejects payment after showtime starts", () => {
        const booking = createBooking({
            startTime: "2027-01-02T09:59:00Z"
        });

        assert.equal(
            canResumeBookingPayment(booking, now),
            false
        );
    });

    it("rejects bookings with invalid expiry dates", () => {
        const booking = createBooking({
            expiresAt: "invalid"
        });

        assert.equal(
            canResumeBookingPayment(booking, now),
            false
        );
    });
});