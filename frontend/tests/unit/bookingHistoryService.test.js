import { test } from "node:test";
import assert from "node:assert/strict";

import {
    createBookingHistoryService
} from "../../src/modules/bookings/services/bookingHistoryService.js";

function createBooking(overrides = {}) {
    return {
        _id: "booking-001",
        bookingReference: "CG-DEMO-1001",
        simulated: true,
        bookingStatus: "confirmed",
        paymentStatus: "paid",
        startTime: new Date(
            Date.now() + 86400000
        ).toISOString(),
        createdAt: "2026-12-20T10:00:00Z",
        ...overrides
    };
}

function createService(bookings = [createBooking()]) {
    return createBookingHistoryService({
        enabled: true,
        initialBookings: bookings
    });
}

test("returns customer booking history", async () => {
    const service = createService();

    const bookings = await service.getMyBookings();

    assert.equal(bookings.length, 1);
    assert.equal(bookings[0]._id, "booking-001");
});

test("returns empty booking history", async () => {
    const service = createService([]);

    const bookings = await service.getMyBookings();

    assert.deepEqual(bookings, []);
});

test("sorts bookings from newest to oldest", async () => {
    const service = createService([
        createBooking({
            _id: "old-booking",
            createdAt: "2026-12-18T10:00:00Z"
        }),
        createBooking({
            _id: "new-booking",
            createdAt: "2026-12-21T10:00:00Z"
        })
    ]);

    const bookings = await service.getMyBookings();

    assert.equal(bookings[0]._id, "new-booking");
    assert.equal(bookings[1]._id, "old-booking");
});

test("retrieves booking by ID", async () => {
    const service = createService();

    const booking = await service.getBookingById(
        "booking-001"
    );

    assert.equal(booking._id, "booking-001");
});

test("rejects unknown booking ID", async () => {
    const service = createService();

    await assert.rejects(
        () => service.getBookingById("unknown"),
        /Booking not found/
    );
});

test("cancels confirmed booking successfully", async () => {
    const service = createService();

    const booking = await service.cancelBooking(
        "booking-001"
    );

    assert.equal(booking.bookingStatus, "cancelled");
    assert.equal(booking.paymentStatus, "refunded");
});

test("updates booking history after cancellation", async () => {
    const service = createService();

    await service.cancelBooking("booking-001");

    const bookings = await service.getMyBookings();

    assert.equal(
        bookings[0].bookingStatus,
        "cancelled"
    );
});

test("cancels pending booking without refund", async () => {
    const service = createService([
        createBooking({
            bookingStatus: "pending",
            paymentStatus: "pending"
        })
    ]);

    const booking = await service.cancelBooking(
        "booking-001"
    );

    assert.equal(booking.bookingStatus, "cancelled");
    assert.equal(booking.paymentStatus, "pending");
});

test("rejects cancellation of unknown booking", async () => {
    const service = createService();

    await assert.rejects(
        () => service.cancelBooking("unknown"),
        /Booking not found/
    );
});

test("rejects repeated booking cancellation", async () => {
    const service = createService();

    await service.cancelBooking("booking-001");

    await assert.rejects(
        () => service.cancelBooking("booking-001"),
        /This booking cannot be cancelled/
    );
});

test("rejects cancellation of past booking", async () => {
    const service = createService([
        createBooking({
            startTime: new Date(
                Date.now() - 86400000
            ).toISOString()
        })
    ]);

    await assert.rejects(
        () => service.cancelBooking("booking-001"),
        /This booking cannot be cancelled/
    );
});

test("protects original booking history from mutation", async () => {
    const service = createService();

    const bookings = await service.getMyBookings();

    bookings[0].bookingStatus = "cancelled";

    const original = await service.getMyBookings();

    assert.equal(
        original[0].bookingStatus,
        "confirmed"
    );
});

test("protects individual booking from mutation", async () => {
    const service = createService();

    const booking = await service.getBookingById(
        "booking-001"
    );

    booking.paymentStatus = "refunded";

    const original = await service.getBookingById(
        "booking-001"
    );

    assert.equal(original.paymentStatus, "paid");
});

test("does not mutate initial booking data", async () => {
    const initialBookings = [createBooking()];

    const service = createService(initialBookings);

    await service.cancelBooking("booking-001");

    assert.equal(
        initialBookings[0].bookingStatus,
        "confirmed"
    );
});

test("rejects history retrieval when demo service is disabled", async () => {
    const service = createBookingHistoryService();

    await assert.rejects(
        () => service.getMyBookings(),
        /API integration is pending/
    );
});

test("rejects individual retrieval when demo service is disabled", async () => {
    const service = createBookingHistoryService();

    await assert.rejects(
        () => service.getBookingById("booking-001"),
        /API integration is pending/
    );
});

test("rejects cancellation when demo service is disabled", async () => {
    const service = createBookingHistoryService();

    await assert.rejects(
        () => service.cancelBooking("booking-001"),
        /API integration is pending/
    );
});