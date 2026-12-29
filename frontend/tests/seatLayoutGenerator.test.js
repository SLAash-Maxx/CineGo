import { test } from "node:test";
import assert from "node:assert/strict";

import {
    generateSeatLayout
} from "../src/modules/seats/utils/seatLayoutGenerator.js";

const hallId = "65f200000000000000000201";

const validConfig = {
    hallId,
    rows: 3,
    seatsPerRow: 4,
    startingSeatNumber: 1
};

test("generates correct total number of seats", () => {
    const seats = generateSeatLayout(validConfig);

    assert.equal(seats.length, 12);
});

test("generates correct row labels", () => {
    const seats = generateSeatLayout(validConfig);

    const rows = [...new Set(seats.map(seat => seat.row))];

    assert.deepEqual(rows, ["A", "B", "C"]);
});

test("generates sequential seat numbers in each row", () => {
    const seats = generateSeatLayout(validConfig);

    const rowA = seats.filter(seat => seat.row === "A");

    assert.deepEqual(
        rowA.map(seat => seat.seatNumber),
        [1, 2, 3, 4]
    );
});

test("supports custom starting seat number", () => {
    const seats = generateSeatLayout({
        ...validConfig,
        startingSeatNumber: 5
    });

    const rowA = seats.filter(seat => seat.row === "A");

    assert.deepEqual(
        rowA.map(seat => seat.seatNumber),
        [5, 6, 7, 8]
    );
});

test("generates standard active seats by default", () => {
    const seats = generateSeatLayout(validConfig);

    assert.ok(
        seats.every(seat =>
            seat.seatType === "standard" &&
            seat.status === "active"
        )
    );
});

test("assigns selected hall ID to every seat", () => {
    const seats = generateSeatLayout(validConfig);

    assert.ok(
        seats.every(seat => seat.hallId === hallId)
    );
});

test("generates unique temporary draft IDs", () => {
    const seats = generateSeatLayout(validConfig);

    const ids = new Set(seats.map(seat => seat._id));

    assert.equal(ids.size, seats.length);

    assert.ok(
        seats.every(seat => seat._id.startsWith("draft-"))
    );
});

test("accepts numeric form input strings", () => {
    const seats = generateSeatLayout({
        hallId,
        rows: "2",
        seatsPerRow: "3",
        startingSeatNumber: "1"
    });

    assert.equal(seats.length, 6);
});

test("rejects missing hall ID", () => {
    assert.throws(() =>
        generateSeatLayout({
            ...validConfig,
            hallId: ""
        })
    );
});

test("rejects invalid row counts", () => {
    for (const rows of [0, -1, 27, 1.5, "", "abc"]) {
        assert.throws(() =>
            generateSeatLayout({
                ...validConfig,
                rows
            })
        );
    }
});

test("rejects invalid seats per row", () => {
    for (const seatsPerRow of [0, -1, 51, 2.5, "", "abc"]) {
        assert.throws(() =>
            generateSeatLayout({
                ...validConfig,
                seatsPerRow
            })
        );
    }
});

test("rejects invalid starting seat numbers", () => {
    for (const startingSeatNumber of [0, -1, 1.5, "", "abc"]) {
        assert.throws(() =>
            generateSeatLayout({
                ...validConfig,
                startingSeatNumber
            })
        );
    }
});

test("rejects layouts exceeding maximum total seats", () => {
    assert.throws(() =>
        generateSeatLayout({
            ...validConfig,
            rows: 26,
            seatsPerRow: 50
        })
    );
});

test("accepts maximum supported layout size", () => {
    const seats = generateSeatLayout({
        ...validConfig,
        rows: 10,
        seatsPerRow: 50
    });

    assert.equal(seats.length, 500);
});

test("rejects seat number overflow", () => {
    assert.throws(() =>
        generateSeatLayout({
            ...validConfig,
            startingSeatNumber: Number.MAX_SAFE_INTEGER
        })
    );
});

test("generation does not mutate input configuration", () => {
    const config = { ...validConfig };
    const original = { ...config };

    generateSeatLayout(config);

    assert.deepEqual(config, original);
});