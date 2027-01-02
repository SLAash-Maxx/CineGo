
import test from "node:test";
import assert from "node:assert/strict";

import {
    canConfirmAdminBooking,
    canCancelAdminBooking,
    canDeleteAdminBooking,
    confirmDemoBooking,
    softDeleteDemoBooking
} from "../../src/modules/bookings/utils/adminBookingValidation.js";

const now = Date.now();

const pendingBooking = {
    _id: "booking-1",
    simulated: true,
    bookingStatus: "pending",
    paymentStatus: "pending",
    startTime: new Date(now + 86400000).toISOString()
};

const confirmedBooking = {
    ...pendingBooking,
    bookingStatus: "confirmed",
    paymentStatus: "paid"
};

const cancelledBooking = {
    ...pendingBooking,
    bookingStatus: "cancelled",
    paymentStatus: "refunded"
};

test("allows confirmation of pending booking", () => {
    assert.equal(
        canConfirmAdminBooking(pendingBooking, now),
        true
    );
});

test("rejects confirmation of confirmed booking", () => {
    assert.equal(
        canConfirmAdminBooking(confirmedBooking, now),
        false
    );
});

test("rejects confirmation of cancelled booking", () => {
    assert.equal(
        canConfirmAdminBooking(cancelledBooking, now),
        false
    );
});

test("rejects confirmation of past showtime", () => {
    assert.equal(
        canConfirmAdminBooking({
            ...pendingBooking,
            startTime: new Date(now - 1000).toISOString()
        }, now),
        false
    );
});

test("rejects confirmation at showtime start", () => {
    assert.equal(
        canConfirmAdminBooking({
            ...pendingBooking,
            startTime: new Date(now).toISOString()
        }, now),
        false
    );
});

test("rejects confirmation of non-demo booking", () => {
    assert.equal(
        canConfirmAdminBooking({
            ...pendingBooking,
            simulated: false
        }, now),
        false
    );
});

test("rejects confirmation of deleted booking", () => {
    assert.equal(
        canConfirmAdminBooking({
            ...pendingBooking,
            deletedAt: new Date(now).toISOString()
        }, now),
        false
    );
});

test("rejects invalid payment status", () => {
    assert.equal(
        canConfirmAdminBooking({
            ...pendingBooking,
            paymentStatus: "failed"
        }, now),
        false
    );
});

test("confirms booking and simulated payment", () => {
    const result = confirmDemoBooking(pendingBooking, now);

    assert.equal(result.bookingStatus, "confirmed");
    assert.equal(result.paymentStatus, "paid");
    assert.ok(result.transactionId.startsWith("DEMO-"));
});

test("confirmation does not mutate original booking", () => {
    confirmDemoBooking(pendingBooking, now);

    assert.equal(pendingBooking.bookingStatus, "pending");
    assert.equal(pendingBooking.paymentStatus, "pending");
});

test("throws when confirmation is invalid", () => {
    assert.throws(
        () => confirmDemoBooking(confirmedBooking, now),
        /cannot be confirmed/
    );
});

test("allows cancellation of pending booking", () => {
    assert.equal(
        canCancelAdminBooking(pendingBooking, now),
        true
    );
});

test("allows cancellation of confirmed booking", () => {
    assert.equal(
        canCancelAdminBooking(confirmedBooking, now),
        true
    );
});

test("rejects cancellation of cancelled booking", () => {
    assert.equal(
        canCancelAdminBooking(cancelledBooking, now),
        false
    );
});

test("allows deletion of cancelled refunded booking", () => {
    assert.equal(
        canDeleteAdminBooking(cancelledBooking),
        true
    );
});

test("rejects deletion of confirmed booking", () => {
    assert.equal(
        canDeleteAdminBooking(confirmedBooking),
        false
    );
});

test("rejects deletion of pending booking", () => {
    assert.equal(
        canDeleteAdminBooking(pendingBooking),
        false
    );
});

test("rejects deletion of cancelled paid booking", () => {
    assert.equal(
        canDeleteAdminBooking({
            ...cancelledBooking,
            paymentStatus: "paid"
        }),
        false
    );
});

test("soft deletes booking without removing its data", () => {
    const result = softDeleteDemoBooking(cancelledBooking, now);

    assert.equal(result.deletedAt, new Date(now).toISOString());
    assert.equal(result._id, cancelledBooking._id);
    assert.equal(result.bookingStatus, "cancelled");
});

test("rejects repeated soft deletion", () => {
    const deleted = softDeleteDemoBooking(cancelledBooking, now);

    assert.throws(
        () => softDeleteDemoBooking(deleted, now),
        /cannot be deleted/
    );
});

const livePendingBooking = {
    ...pendingBooking,
    simulated: false,
    paymentSimulated: true,
    expiresAt: new Date(now + 300000).toISOString()
};

test("allows confirmation of valid live pending booking", () => {
    assert.equal(
        canConfirmAdminBooking(livePendingBooking, now),
        true
    );
});

test("rejects confirmation of expired live booking", () => {
    assert.equal(
        canConfirmAdminBooking({
            ...livePendingBooking,
            expiresAt: new Date(now - 1000).toISOString()
        }, now),
        false
    );
});

test("rejects confirmation at exact expiry time", () => {
    assert.equal(
        canConfirmAdminBooking({
            ...livePendingBooking,
            expiresAt: new Date(now).toISOString()
        }, now),
        false
    );
});

test("rejects live confirmation with invalid expiry", () => {
    assert.equal(
        canConfirmAdminBooking({
            ...livePendingBooking,
            expiresAt: "invalid-date"
        }, now),
        false
    );
});

test("allows cancellation of live pending booking", () => {
    assert.equal(
        canCancelAdminBooking(livePendingBooking, now),
        true
    );
});

test("allows cancellation of live confirmed booking", () => {
    assert.equal(
        canCancelAdminBooking({
            ...confirmedBooking,
            simulated: false
        }, now),
        true
    );
});

test("rejects cancellation of checked-in booking", () => {
    assert.equal(
        canCancelAdminBooking({
            ...confirmedBooking,
            simulated: false,
            checkInStatus: "checked_in"
        }, now),
        false
    );
});

test("allows soft deletion of cancelled live booking", () => {
    assert.equal(
        canDeleteAdminBooking({
            ...cancelledBooking,
            simulated: false
        }),
        true
    );
});

test("rejects deletion of confirmed live booking", () => {
    assert.equal(
        canDeleteAdminBooking({
            ...confirmedBooking,
            simulated: false
        }),
        false
    );
});

test("prevents demo confirmation of live booking", () => {
    assert.throws(
        () => confirmDemoBooking(livePendingBooking, now),
        /cannot be confirmed/
    );
});

test("prevents demo deletion of live booking", () => {
    assert.throws(
        () => softDeleteDemoBooking({
            ...cancelledBooking,
            simulated: false
        }, now),
        /cannot be deleted/
    );
});