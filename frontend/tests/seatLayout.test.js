import { test } from "node:test";
import assert from "node:assert/strict";

import {
    groupSeatsByRow,
    getSeatVisualState
} from "../src/modules/seats/utils/seatLayout.js";

test("returns empty layout when no seats exist", () => {
    assert.deepEqual(groupSeatsByRow([]), []);
});

test("groups seats by row in sorted order", () => {
    const seats = [
        { row: "B", seatNumber: 1 },
        { row: "A", seatNumber: 1 },
        { row: "A", seatNumber: 2 }
    ];

    const result = groupSeatsByRow(seats);

    assert.equal(result.length, 2);
    assert.equal(result[0].row, "A");
    assert.equal(result[0].seats.length, 2);
    assert.equal(result[1].row, "B");
});

test("sorts seat numbers numerically", () => {
    const seats = [
        { row: "A", seatNumber: 10 },
        { row: "A", seatNumber: 2 },
        { row: "A", seatNumber: 1 }
    ];

    const result = groupSeatsByRow(seats);

    assert.deepEqual(
        result[0].seats.map((seat) => seat.seatNumber),
        [1, 2, 10]
    );
});

test("grouping does not mutate original seats", () => {
    const seats = [
        { row: "A", seatNumber: 2 },
        { row: "A", seatNumber: 1 }
    ];

    const original = structuredClone(seats);

    groupSeatsByRow(seats);

    assert.deepEqual(seats, original);
});

test("identifies active standard seats", () => {
    assert.equal(
        getSeatVisualState({
            seatType: "standard",
            status: "active"
        }),
        "standard"
    );
});

test("identifies active premium seats", () => {
    assert.equal(
        getSeatVisualState({
            seatType: "premium",
            status: "active"
        }),
        "premium"
    );
});

test("unavailable status overrides seat type", () => {
    assert.equal(
        getSeatVisualState({
            seatType: "premium",
            status: "unavailable"
        }),
        "unavailable"
    );
});

test("unknown seat types are treated as unavailable", () => {
    assert.equal(
        getSeatVisualState({
            seatType: "unknown",
            status: "active"
        }),
        "unavailable"
    );
});