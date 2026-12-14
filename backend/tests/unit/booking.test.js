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

    it("should reject a null booking request", () => {
    const result = validateBooking(null);

    assert.equal(result.isValid, false);
    });

    it("should reject an array booking request", () => {
        const result = validateBooking([]);

        assert.equal(result.isValid, false);
    });

    it("should reject a string booking request", () => {
        const result = validateBooking("invalid");

        assert.equal(result.isValid, false);
    });

    it("should reject an empty booking request", () => {
        const result = validateBooking({});

        assert.equal(result.isValid, false);
    });

    it("should reject duplicate seat IDs with different cases", () => {
        const showtimeId = new mongoose.Types.ObjectId().toString();
        const seatId = "507f1f77bcf86cd799439011";

        const result = validateBooking({
            showtimeId,
            seatIds: [seatId, seatId.toUpperCase()]
        });

        assert.equal(result.isValid, false);
    });
});