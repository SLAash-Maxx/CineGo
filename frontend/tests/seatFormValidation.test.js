import { test } from "node:test";
import assert from "node:assert/strict";

import {
    validateSeatDraft
} from "../src/modules/seats/utils/seatFormValidation.js";

const validDraft = {
    row: "A",
    seatNumber: 1,
    seatType: "standard",
    status: "active"
};

test("accepts a valid seat draft", () => {
    const result = validateSeatDraft(validDraft);

    assert.equal(result.valid, true);
    assert.deepEqual(result.errors, {});
});

test("rejects missing or blank row", () => {
    const result = validateSeatDraft({
        ...validDraft,
        row: " "
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.row);
});

test("rejects invalid seat numbers", () => {
    for (const seatNumber of [
        "",
        0,
        -1,
        1.5,
        "abc",
        Number.MAX_SAFE_INTEGER + 1
    ]) {
        const result = validateSeatDraft({
            ...validDraft,
            seatNumber
        });

        assert.equal(result.valid, false);
        assert.ok(result.errors.seatNumber);
    }
});

test("rejects unsupported seat type", () => {
    const result = validateSeatDraft({
        ...validDraft,
        seatType: "unknown"
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.seatType);
});

test("rejects unsupported seat status", () => {
    const result = validateSeatDraft({
        ...validDraft,
        status: "booked"
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.status);
});

test("rejects duplicate seat regardless of row letter case", () => {
    const existingSeats = [
        { ...validDraft, _id: "seat-1" }
    ];

    const result = validateSeatDraft(
        { ...validDraft, row: " a " },
        existingSeats
    );

    assert.equal(result.valid, false);
    assert.ok(result.errors.seatNumber);
});

test("allows different row or seat number", () => {
    const existingSeats = [
        { ...validDraft, _id: "seat-1" }
    ];

    assert.equal(
        validateSeatDraft(
            { ...validDraft, row: "B" },
            existingSeats
        ).valid,
        true
    );

    assert.equal(
        validateSeatDraft(
            { ...validDraft, seatNumber: 2 },
            existingSeats
        ).valid,
        true
    );
});

test("allows editing an existing seat without self duplication", () => {
    const seat = {
        ...validDraft,
        _id: "seat-1"
    };

    const result = validateSeatDraft(
        { ...seat, seatType: "premium" },
        [seat]
    );

    assert.equal(result.valid, true);
});

test("detects duplicate draft seats without IDs", () => {
    const result = validateSeatDraft(
        validDraft,
        [{ ...validDraft }]
    );

    assert.equal(result.valid, false);
    assert.ok(result.errors.seatNumber);
});

test("validation does not mutate input data", () => {
    const draft = {
        ...validDraft,
        row: " a "
    };

    const original = structuredClone(draft);

    validateSeatDraft(draft);

    assert.deepEqual(draft, original);
});