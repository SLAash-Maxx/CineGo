
import { test } from "node:test";
import assert from "node:assert/strict";

import {
    isValidObjectId,
    isSeatSelectable,
    toggleSeatSelection,
    reconcileSeatSelection,
    getSelectedSeats,
    getSeatLabel,
    validateSeatSelection
} from "../src/modules/seats/utils/seatSelection.js";

const showtimeId = "507f1f77bcf86cd799439011";

const seatA = {
    _id: "507f1f77bcf86cd799439012",
    row: "A",
    seatNumber: 1,
    seatType: "standard",
    status: "active",
    availability: "available"
};

const seatB = {
    ...seatA,
    _id: "507f1f77bcf86cd799439013",
    seatNumber: 2
};

const seats = [seatA, seatB];

test("accepts valid MongoDB ObjectId", () => {
    assert.equal(isValidObjectId(showtimeId), true);
});

test("rejects invalid MongoDB ObjectIds", () => {
    for (const value of [
        null, undefined, 123, "", "invalid"
    ]) {
        assert.equal(isValidObjectId(value), false);
    }
});

test("accepts uppercase MongoDB ObjectId", () => {
    assert.equal(
        isValidObjectId(showtimeId.toUpperCase()),
        true
    );
});

test("available active seat is selectable", () => {
    assert.equal(isSeatSelectable(seatA), true);
});

test("selects an available seat", () => {
    assert.deepEqual(
        toggleSeatSelection([], seatA),
        [seatA._id]
    );
});

test("deselects an already selected seat", () => {
    assert.deepEqual(
        toggleSeatSelection([seatA._id], seatA),
        []
    );
});

test("rejects booked seats", () => {
    assert.deepEqual(
        toggleSeatSelection([], {
            ...seatA,
            availability: "booked"
        }),
        []
    );
});

test("rejects held seats", () => {
    assert.deepEqual(
        toggleSeatSelection([], {
            ...seatA,
            availability: "held"
        }),
        []
    );
});

test("rejects unavailable seats", () => {
    assert.deepEqual(
        toggleSeatSelection([], {
            ...seatA,
            availability: "unavailable"
        }),
        []
    );
});

test("rejects inactive seats", () => {
    assert.equal(
        isSeatSelectable({
            ...seatA,
            status: "inactive"
        }),
        false
    );
});

test("rejects malformed seat objects", () => {
    assert.equal(isSeatSelectable(null), false);
    assert.equal(isSeatSelectable({}), false);
});

test("supports selecting multiple seats", () => {
    assert.deepEqual(
        toggleSeatSelection([seatA._id], seatB),
        [seatA._id, seatB._id]
    );
});

test("selection does not mutate original array", () => {
    const original = [seatA._id];

    toggleSeatSelection(original, seatB);

    assert.deepEqual(original, [seatA._id]);
});

test("normalizes uppercase seat IDs", () => {
    assert.deepEqual(
        toggleSeatSelection([], {
            ...seatA,
            _id: seatA._id.toUpperCase()
        }),
        [seatA._id]
    );
});

test("deselects matching IDs regardless of case", () => {
    assert.deepEqual(
        toggleSeatSelection(
            [seatA._id.toUpperCase()],
            seatA
        ),
        []
    );
});

test("removes seats that become held", () => {
    assert.deepEqual(
        reconcileSeatSelection(
            [seatA._id, seatB._id],
            [
                {
                    ...seatA,
                    availability: "held"
                },
                seatB
            ]
        ),
        [seatB._id]
    );
});

test("removes missing seats from selection", () => {
    assert.deepEqual(
        reconcileSeatSelection(
            [seatA._id, seatB._id],
            [seatA]
        ),
        [seatA._id]
    );
});

test("reconciliation removes duplicate IDs", () => {
    assert.deepEqual(
        reconcileSeatSelection(
            [seatA._id, seatA._id.toUpperCase()],
            seats
        ),
        [seatA._id]
    );
});

test("retrieves selected seat details", () => {
    assert.deepEqual(
        getSelectedSeats([seatB._id], seats),
        [seatB]
    );
});

test("generates correct seat label", () => {
    assert.equal(getSeatLabel(seatA), "A1");
    assert.equal(getSeatLabel(seatB), "A2");
});

test("rejects invalid showtime ID", () => {
    const result = validateSeatSelection(
        "invalid",
        [seatA._id],
        seats
    );

    assert.equal(result.valid, false);
    assert.equal(result.message, "Invalid showtime ID");
});

test("rejects empty seat selection", () => {
    const result = validateSeatSelection(
        showtimeId,
        [],
        seats
    );

    assert.equal(result.valid, false);
});

test("rejects invalid seat ID", () => {
    const result = validateSeatSelection(
        showtimeId,
        ["invalid"],
        seats
    );

    assert.equal(result.valid, false);
});

test("rejects duplicate seat IDs", () => {
    const result = validateSeatSelection(
        showtimeId,
        [seatA._id, seatA._id],
        seats
    );

    assert.equal(result.valid, false);
});

test("rejects case-insensitive duplicate IDs", () => {
    const result = validateSeatSelection(
        showtimeId,
        [seatA._id, seatA._id.toUpperCase()],
        seats
    );

    assert.equal(result.valid, false);

    assert.equal(
        result.message,
        "Duplicate seat selection is not allowed"
    );
});

test("rejects selected seat that is no longer available", () => {
    const result = validateSeatSelection(
        showtimeId,
        [seatA._id],
        [{
            ...seatA,
            availability: "booked"
        }]
    );

    assert.equal(result.valid, false);
});

test("rejects seat missing from availability response", () => {
    const result = validateSeatSelection(
        showtimeId,
        [seatB._id],
        [seatA]
    );

    assert.equal(result.valid, false);
});

test("accepts valid multiple seat selection", () => {
    const result = validateSeatSelection(
        showtimeId,
        [seatA._id, seatB._id],
        seats
    );

    assert.equal(result.valid, true);
});
