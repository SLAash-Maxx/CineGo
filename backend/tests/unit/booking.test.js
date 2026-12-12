const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
    validateBooking
} = require("../../utils/bookingValidation");

describe("Booking Validation", function () {
    const showtimeId = new mongoose.Types.ObjectId().toString();
    const seatId = new mongoose.Types.ObjectId().toString();

    it("should accept valid booking data", function () {
        const result = validateBooking({
            showtimeId,
            seatIds: [seatId]
        });

        assert.equal(result.isValid, true);
    });

    it("should reject an invalid showtime ID", function () {
        const result = validateBooking({
            showtimeId: "invalid",
            seatIds: [seatId]
        });

        assert.equal(result.isValid, false);
    });

    it("should reject empty seat selection", function () {
        const result = validateBooking({
            showtimeId,
            seatIds: []
        });

        assert.equal(result.isValid, false);
    });

    it("should reject invalid seat IDs", function () {
        const result = validateBooking({
            showtimeId,
            seatIds: ["invalid"]
        });

        assert.equal(result.isValid, false);
    });

    it("should reject duplicate seats", function () {
        const result = validateBooking({
            showtimeId,
            seatIds: [seatId, seatId]
        });

        assert.equal(result.isValid, false);
    });
});