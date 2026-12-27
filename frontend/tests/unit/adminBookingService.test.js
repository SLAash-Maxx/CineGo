
import test from "node:test";
import assert from "node:assert/strict";

import {
    createBookingHistoryService
} from "../../src/modules/bookings/services/bookingHistoryService.js";

function createTestService(enabled = true) {
    const now = Date.now();

    const base = {
        simulated: true,
        startTime: new Date(now + 86400000).toISOString(),
        createdAt: new Date(now).toISOString(),
        totalAmount: 1500
    };

    return createBookingHistoryService({
        enabled,
        initialBookings: [
            {
                ...base,
                _id: "1",
                bookingStatus: "pending",
                paymentStatus: "pending"
            },
            {
                ...base,
                _id: "2",
                bookingStatus: "confirmed",
                paymentStatus: "paid"
            },
            {
                ...base,
                _id: "3",
                bookingStatus: "cancelled",
                paymentStatus: "refunded"
            }
        ]
    });
}

test("confirms a pending booking", async () => {
    const service = createTestService();
    const result = await service.confirmAdminBooking("1");

    assert.equal(result.bookingStatus, "confirmed");
    assert.equal(result.paymentStatus, "paid");
});

test("confirmation updates customer history", async () => {
    const service = createTestService();

    await service.confirmAdminBooking("1");

    const booking = await service.getBookingById("1");

    assert.equal(booking.bookingStatus, "confirmed");
    assert.equal(booking.paymentStatus, "paid");
});

test("rejects repeated confirmation", async () => {
    const service = createTestService();

    await service.confirmAdminBooking("1");

    await assert.rejects(
        service.confirmAdminBooking("1"),
        /cannot be confirmed/
    );
});

test("rejects confirmation of cancelled booking", async () => {
    const service = createTestService();

    await assert.rejects(
        service.confirmAdminBooking("3"),
        /cannot be confirmed/
    );
});

test("cancels confirmed booking and simulates refund", async () => {
    const service = createTestService();
    const result = await service.cancelAdminBooking("2");

    assert.equal(result.bookingStatus, "cancelled");
    assert.equal(result.paymentStatus, "refunded");
});

test("cancels pending booking", async () => {
    const service = createTestService();
    const result = await service.cancelAdminBooking("1");

    assert.equal(result.bookingStatus, "cancelled");
    assert.equal(result.paymentStatus, "pending");
});

test("cancellation updates customer history", async () => {
    const service = createTestService();

    await service.cancelAdminBooking("2");

    const booking = await service.getBookingById("2");

    assert.equal(booking.bookingStatus, "cancelled");
    assert.equal(booking.paymentStatus, "refunded");
});

test("rejects repeated cancellation", async () => {
    const service = createTestService();

    await service.cancelAdminBooking("2");

    await assert.rejects(
        service.cancelAdminBooking("2"),
        /cannot be cancelled/
    );
});

test("soft deletes cancelled booking", async () => {
    const service = createTestService();
    const result = await service.deleteAdminBooking("3");

    assert.ok(result.deletedAt);
    assert.equal(result.bookingStatus, "cancelled");
});

test("soft deletion preserves customer history", async () => {
    const service = createTestService();

    await service.deleteAdminBooking("3");

    const bookings = await service.getMyBookings();

    assert.equal(bookings.length, 3);
    assert.ok(
        bookings.find(item => item._id === "3").deletedAt
    );
});

test("rejects deletion of pending booking", async () => {
    const service = createTestService();

    await assert.rejects(
        service.deleteAdminBooking("1"),
        /cannot be deleted/
    );
});

test("rejects deletion of confirmed booking", async () => {
    const service = createTestService();

    await assert.rejects(
        service.deleteAdminBooking("2"),
        /cannot be deleted/
    );
});

test("rejects repeated deletion", async () => {
    const service = createTestService();

    await service.deleteAdminBooking("3");

    await assert.rejects(
        service.deleteAdminBooking("3"),
        /cannot be deleted/
    );
});

test("rejects confirmation of missing booking", async () => {
    const service = createTestService();

    await assert.rejects(
        service.confirmAdminBooking("unknown"),
        /Booking not found/
    );
});

test("rejects cancellation of missing booking", async () => {
    const service = createTestService();

    await assert.rejects(
        service.cancelAdminBooking("unknown"),
        /Booking not found/
    );
});

test("rejects deletion of missing booking", async () => {
    const service = createTestService();

    await assert.rejects(
        service.deleteAdminBooking("unknown"),
        /Booking not found/
    );
});

test("rejects confirmation when demo mode is disabled", async () => {
    const service = createTestService(false);

    await assert.rejects(
        service.confirmAdminBooking("1"),
        /API integration is pending/
    );
});

test("rejects cancellation when demo mode is disabled", async () => {
    const service = createTestService(false);

    await assert.rejects(
        service.cancelAdminBooking("2"),
        /API integration is pending/
    );
});

test("rejects deletion when demo mode is disabled", async () => {
    const service = createTestService(false);

    await assert.rejects(
        service.deleteAdminBooking("3"),
        /API integration is pending/
    );
});

test("returned booking cannot mutate stored data", async () => {
    const service = createTestService();

    const result = await service.confirmAdminBooking("1");

    result.bookingStatus = "cancelled";

    const stored = await service.getBookingById("1");

    assert.equal(stored.bookingStatus, "confirmed");
});
