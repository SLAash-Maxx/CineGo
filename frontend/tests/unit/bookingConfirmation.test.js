import { test } from "node:test";
import assert from "node:assert/strict";

import {
    createBookingConfirmation
} from "../../src/modules/bookings/utils/bookingConfirmation.js";

function createValidBooking() {
    return {
        showtimeId: "675000000000000000000001",
        movie: {
            title: "Interstellar",
            language: "English",
            duration: 169
        },
        cinema: {
            name: "CineGo Colombo"
        },
        hall: {
            name: "Hall 01",
            screenType: "IMAX"
        },
        startTime: new Date(
            Date.now() + 86400000
        ).toISOString(),
        ticketPrice: 1500,
        selectedSeats: [
            {
                _id: "675000000000000000000005",
                row: "A",
                seatNumber: 1
            },
            {
                _id: "675000000000000000000006",
                row: "A",
                seatNumber: 2
            }
        ]
    };
}

function createValidPayment() {
    return {
        success: true,
        simulated: true,
        transactionId: `DEMO-${crypto.randomUUID()}`,
        amount: 3000,
        currency: "LKR",
        paymentStatus: "paid",
        paidAt: new Date().toISOString()
    };
}

test("creates a valid demo booking confirmation", () => {
    const result = createBookingConfirmation(
        createValidBooking(),
        createValidPayment()
    );

    assert.equal(result.bookingStatus, "confirmed");
    assert.equal(result.paymentStatus, "paid");
    assert.equal(result.simulated, true);
    assert.equal(result.totalAmount, 3000);
    assert.equal(result.seatCount, 2);
});

test("generates a demo booking reference", () => {
    const result = createBookingConfirmation(
        createValidBooking(),
        createValidPayment()
    );

    assert.match(result.bookingReference, /^CG-DEMO-/);
});

test("generates unique booking references", () => {
    const first = createBookingConfirmation(
        createValidBooking(),
        createValidPayment()
    );

    const second = createBookingConfirmation(
        createValidBooking(),
        createValidPayment()
    );

    assert.notEqual(
        first.bookingReference,
        second.bookingReference
    );
});

test("preserves booking and seat details", () => {
    const booking = createValidBooking();

    const result = createBookingConfirmation(
        booking,
        createValidPayment()
    );

    assert.deepEqual(result.movie, booking.movie);
    assert.deepEqual(result.cinema, booking.cinema);
    assert.deepEqual(result.hall, booking.hall);
    assert.deepEqual(
        result.selectedSeats,
        booking.selectedSeats
    );
    assert.equal(result.showtimeId, booking.showtimeId);
    assert.equal(result.startTime, booking.startTime);
});

test("preserves payment transaction details", () => {
    const payment = createValidPayment();

    const result = createBookingConfirmation(
        createValidBooking(),
        payment
    );

    assert.equal(
        result.transactionId,
        payment.transactionId
    );

    assert.equal(result.confirmedAt, payment.paidAt);
    assert.equal(result.currency, "LKR");
});

test("rejects missing booking data", () => {
    assert.throws(() =>
        createBookingConfirmation(
            null,
            createValidPayment()
        )
    );
});

test("rejects missing payment data", () => {
    assert.throws(() =>
        createBookingConfirmation(
            createValidBooking(),
            null
        )
    );
});

test("rejects unsuccessful payment", () => {
    const payment = createValidPayment();
    payment.success = false;

    assert.throws(() =>
        createBookingConfirmation(
            createValidBooking(),
            payment
        )
    );
});

test("rejects non-simulated payment", () => {
    const payment = createValidPayment();
    payment.simulated = false;

    assert.throws(() =>
        createBookingConfirmation(
            createValidBooking(),
            payment
        )
    );
});

test("rejects pending payment", () => {
    const payment = createValidPayment();
    payment.paymentStatus = "pending";

    assert.throws(() =>
        createBookingConfirmation(
            createValidBooking(),
            payment
        )
    );
});

test("rejects mismatched payment amount", () => {
    const payment = createValidPayment();
    payment.amount = 1000;

    assert.throws(() =>
        createBookingConfirmation(
            createValidBooking(),
            payment
        )
    );
});

test("rejects invalid payment currency", () => {
    const payment = createValidPayment();
    payment.currency = "USD";

    assert.throws(() =>
        createBookingConfirmation(
            createValidBooking(),
            payment
        )
    );
});

test("rejects invalid transaction reference", () => {
    const payment = createValidPayment();
    payment.transactionId = "INVALID-123";

    assert.throws(() =>
        createBookingConfirmation(
            createValidBooking(),
            payment
        )
    );
});

test("rejects invalid payment timestamp", () => {
    const payment = createValidPayment();
    payment.paidAt = "invalid-date";

    assert.throws(() =>
        createBookingConfirmation(
            createValidBooking(),
            payment
        )
    );
});

test("rejects empty seat selection", () => {
    const booking = createValidBooking();
    booking.selectedSeats = [];

    assert.throws(() =>
        createBookingConfirmation(
            booking,
            createValidPayment()
        )
    );
});

test("rejects duplicate selected seats", () => {
    const booking = createValidBooking();

    booking.selectedSeats.push(
        booking.selectedSeats[0]
    );

    assert.throws(() =>
        createBookingConfirmation(
            booking,
            createValidPayment()
        )
    );
});