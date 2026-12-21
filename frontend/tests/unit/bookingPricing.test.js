import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
    calculateBookingTotal
} from "../../src/modules/bookings/utils/bookingPricing.js";

describe("Booking Price Calculation", () => {

    it("calculates total for multiple tickets", () => {
        assert.equal(calculateBookingTotal(1500, 2), 3000);
    });

    it("calculates total for a single ticket", () => {
        assert.equal(calculateBookingTotal(1500, 1), 1500);
    });

    it("calculates decimal ticket prices", () => {
        assert.equal(calculateBookingTotal(1250.50, 3), 3751.50);
    });

    it("rounds total to two decimal places", () => {
        assert.equal(calculateBookingTotal(10.333, 3), 31);
    });

    it("allows zero ticket price", () => {
        assert.equal(calculateBookingTotal(0, 2), 0);
    });

    it("rejects negative ticket prices", () => {
        assert.throws(
            () => calculateBookingTotal(-500, 2),
            /Invalid ticket price/
        );
    });

    it("rejects non-numeric ticket prices", () => {
        assert.throws(
            () => calculateBookingTotal("1500", 2),
            /Invalid ticket price/
        );
    });

    it("rejects zero tickets", () => {
        assert.throws(
            () => calculateBookingTotal(1500, 0),
            /Invalid number of tickets/
        );
    });

    it("rejects negative ticket counts", () => {
        assert.throws(
            () => calculateBookingTotal(1500, -2),
            /Invalid number of tickets/
        );
    });

    it("rejects fractional ticket counts", () => {
        assert.throws(
            () => calculateBookingTotal(1500, 1.5),
            /Invalid number of tickets/
        );
    });

    it("rejects infinite ticket prices", () => {
        assert.throws(
            () => calculateBookingTotal(Infinity, 2),
            /Invalid ticket price/
        );
    });

    it("rejects overflowing total amounts", () => {
        assert.throws(
            () => calculateBookingTotal(Number.MAX_VALUE, 2),
            /Invalid total amount/
        );
    });

});