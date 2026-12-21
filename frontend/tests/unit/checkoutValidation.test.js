import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
    validateCheckoutData
} from "../../src/modules/bookings/utils/checkoutValidation.js";

import {
    mockBookingData
} from "../../src/modules/bookings/mocks/bookingMockData.js";

function createValidBooking() {
    return structuredClone(mockBookingData);
}

describe("Checkout Data Validation", () => {

    it("accepts valid booking details", () => {
        const data = createValidBooking();

        assert.deepEqual(
            validateCheckoutData(data),
            data
        );
    });

    it("rejects missing booking data", () => {
        assert.throws(
            () => validateCheckoutData(null),
            /Booking details are missing/
        );
    });

    it("rejects missing showtime", () => {
        const data = createValidBooking();
        delete data.showtimeId;

        assert.throws(
            () => validateCheckoutData(data),
            /Showtime is missing/
        );
    });

    it("rejects missing movie details", () => {
        const data = createValidBooking();
        delete data.movie;

        assert.throws(
            () => validateCheckoutData(data),
            /Movie details are missing/
        );
    });

    it("rejects missing cinema details", () => {
        const data = createValidBooking();
        delete data.cinema;

        assert.throws(
            () => validateCheckoutData(data),
            /Cinema or hall details are missing/
        );
    });

    it("rejects missing hall details", () => {
        const data = createValidBooking();
        delete data.hall;

        assert.throws(
            () => validateCheckoutData(data),
            /Cinema or hall details are missing/
        );
    });

    it("rejects invalid showtime dates", () => {
        const data = createValidBooking();
        data.startTime = "invalid-date";

        assert.throws(
            () => validateCheckoutData(data),
            /Invalid showtime date/
        );
    });

    it("rejects empty seat selection", () => {
        const data = createValidBooking();
        data.selectedSeats = [];

        assert.throws(
            () => validateCheckoutData(data),
            /No seats selected/
        );
    });

    it("rejects invalid seat details", () => {
        const data = createValidBooking();
        data.selectedSeats[0].seatNumber = -1;

        assert.throws(
            () => validateCheckoutData(data),
            /Invalid seat details/
        );
    });

    it("rejects duplicate seats", () => {
        const data = createValidBooking();

        data.selectedSeats.push({
            ...data.selectedSeats[0]
        });

        assert.throws(
            () => validateCheckoutData(data),
            /Duplicate seats selected/
        );
    });

    it("rejects negative ticket prices", () => {
        const data = createValidBooking();
        data.ticketPrice = -1500;

        assert.throws(
            () => validateCheckoutData(data),
            /Invalid ticket price/
        );
    });

    it("rejects missing ticket prices", () => {
        const data = createValidBooking();
        delete data.ticketPrice;

        assert.throws(
            () => validateCheckoutData(data),
            /Invalid ticket price/
        );
    });

});