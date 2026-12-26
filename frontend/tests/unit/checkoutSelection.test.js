import test from "node:test";
import assert from "node:assert/strict";

import {
    validateCheckoutSelection
} from "../../src/modules/bookings/utils/checkoutSelection.js";

const showtimeId = "507f1f77bcf86cd799439011";
const seatId = "507f1f77bcf86cd799439012";
const secondSeatId = "507f1f77bcf86cd799439013";

const validSelection = {
    showtimeId,
    seatIds: [seatId, secondSeatId]
};

test("accepts valid checkout selection", () => {
    assert.deepEqual(
        validateCheckoutSelection(validSelection),
        validSelection
    );
});

test("rejects missing selection", () => {
    assert.throws(
        () => validateCheckoutSelection(null),
        /Please select/
    );
});

test("rejects invalid selection type", () => {
    assert.throws(
        () => validateCheckoutSelection("invalid"),
        /Please select/
    );
});

test("rejects missing showtime ID", () => {
    assert.throws(
        () => validateCheckoutSelection({
            seatIds: [seatId]
        }),
        /Invalid showtime ID/
    );
});

test("rejects invalid showtime ID", () => {
    assert.throws(
        () => validateCheckoutSelection({
            ...validSelection,
            showtimeId: "invalid"
        }),
        /Invalid showtime ID/
    );
});

test("rejects missing seat IDs", () => {
    assert.throws(
        () => validateCheckoutSelection({ showtimeId }),
        /Please select at least one seat/
    );
});

test("rejects empty seat selection", () => {
    assert.throws(
        () => validateCheckoutSelection({
            showtimeId,
            seatIds: []
        }),
        /Please select at least one seat/
    );
});

test("rejects non-array seat IDs", () => {
    assert.throws(
        () => validateCheckoutSelection({
            showtimeId,
            seatIds: seatId
        }),
        /Please select at least one seat/
    );
});

test("rejects invalid seat ID", () => {
    assert.throws(
        () => validateCheckoutSelection({
            showtimeId,
            seatIds: ["invalid"]
        }),
        /Invalid seat ID/
    );
});

test("rejects duplicate seat IDs", () => {
    assert.throws(
        () => validateCheckoutSelection({
            showtimeId,
            seatIds: [seatId, seatId]
        }),
        /Duplicate selected seats/
    );
});

test("rejects case-insensitive duplicate IDs", () => {
    assert.throws(
        () => validateCheckoutSelection({
            showtimeId,
            seatIds: [seatId, seatId.toUpperCase()]
        }),
        /Duplicate selected seats/
    );
});

test("normalizes uppercase IDs", () => {
    const result = validateCheckoutSelection({
        showtimeId: showtimeId.toUpperCase(),
        seatIds: [seatId.toUpperCase()]
    });

    assert.deepEqual(result, {
        showtimeId,
        seatIds: [seatId]
    });
});

test("ignores client-supplied price and user details", () => {
    const result = validateCheckoutSelection({
        ...validSelection,
        ticketPrice: 1,
        totalAmount: 1,
        userId: "fake-user",
        role: "admin"
    });

    assert.deepEqual(result, validSelection);
});

test("does not modify original selection", () => {
    const selection = {
        showtimeId: showtimeId.toUpperCase(),
        seatIds: [seatId.toUpperCase()]
    };

    const original = structuredClone(selection);

    validateCheckoutSelection(selection);

    assert.deepEqual(selection, original);
});

test("rejects sparse seat ID arrays", () => {
    assert.throws(
        () => validateCheckoutSelection({
            showtimeId: "675000000000000000000001",
            seatIds: new Array(2)
        }),
        /Invalid seat ID/
    );
});