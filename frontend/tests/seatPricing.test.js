
import { test } from "node:test";
import assert from "node:assert/strict";

import {
    calculateSeatTotal,
    formatSeatCurrency,
    getSeatPriceSummary
} from "../src/modules/seats/utils/seatPricing.js";

test("calculates total for one seat", () => {
    assert.equal(
        calculateSeatTotal(1500, 1),
        1500
    );
});

test("calculates total for multiple seats", () => {
    assert.equal(
        calculateSeatTotal(1500, 3),
        4500
    );
});

test("returns zero when no seats are selected", () => {
    assert.equal(
        calculateSeatTotal(1500, 0),
        0
    );
});

test("accepts zero ticket price", () => {
    assert.equal(
        calculateSeatTotal(0, 2),
        0
    );
});

test("supports decimal ticket prices", () => {
    assert.equal(
        calculateSeatTotal(1250.50, 3),
        3751.50
    );
});

test("rounds total to two decimal places", () => {
    assert.equal(
        calculateSeatTotal(100.123, 3),
        300.37
    );
});

test("rejects negative ticket price", () => {
    assert.throws(
        () => calculateSeatTotal(-100, 2),
        /Invalid ticket price/
    );
});

test("rejects non-numeric ticket prices", () => {
    for (const value of [
        "1500", null, undefined, NaN, Infinity
    ]) {
        assert.throws(
            () => calculateSeatTotal(value, 2),
            /Invalid ticket price/
        );
    }
});

test("rejects negative seat count", () => {
    assert.throws(
        () => calculateSeatTotal(1500, -1),
        /Invalid number of tickets/
    );
});

test("rejects fractional seat count", () => {
    assert.throws(
        () => calculateSeatTotal(1500, 1.5),
        /Invalid number of tickets/
    );
});

test("rejects invalid seat count types", () => {
    for (const value of [
        "2", null, undefined, NaN, Infinity
    ]) {
        assert.throws(
            () => calculateSeatTotal(1500, value),
            /Invalid number of tickets/
        );
    }
});

test("rejects unsafe integer seat count", () => {
    assert.throws(
        () => calculateSeatTotal(
            1500,
            Number.MAX_SAFE_INTEGER + 1
        ),
        /Invalid number of tickets/
    );
});

test("rejects total amount overflow", () => {
    assert.throws(
        () => calculateSeatTotal(
            Number.MAX_VALUE,
            2
        ),
        /Invalid total amount/
    );
});

test("formats currency using LKR and en-LK", () => {
    const expected = new Intl.NumberFormat(
        "en-LK",
        {
            style: "currency",
            currency: "LKR"
        }
    ).format(3000);

    assert.equal(
        formatSeatCurrency(3000),
        expected
    );
});

test("rejects invalid currency amounts", () => {
    for (const value of [
        -1, NaN, Infinity, "3000", null
    ]) {
        assert.throws(
            () => formatSeatCurrency(value),
            /Invalid currency amount/
        );
    }
});

test("creates selected seat price summary", () => {
    const selectedSeats = [
        { row: "A", seatNumber: 1 },
        { row: "A", seatNumber: 2 }
    ];

    assert.deepEqual(
        getSeatPriceSummary(
            1500,
            selectedSeats
        ),
        {
            ticketPrice: 1500,
            seatCount: 2,
            totalAmount: 3000,
            currency: "LKR"
        }
    );
});

test("creates empty selection price summary", () => {
    assert.deepEqual(
        getSeatPriceSummary(1500, []),
        {
            ticketPrice: 1500,
            seatCount: 0,
            totalAmount: 0,
            currency: "LKR"
        }
    );
});

test("rejects invalid selected seat collection", () => {
    assert.throws(
        () => getSeatPriceSummary(1500, null),
        /Invalid seat selection/
    );
});

test("uses same showtime price for all seat types", () => {
    const selectedSeats = [
        { seatType: "standard" },
        { seatType: "vip" }
    ];

    const summary = getSeatPriceSummary(
        1500,
        selectedSeats
    );

    assert.equal(summary.totalAmount, 3000);
});
