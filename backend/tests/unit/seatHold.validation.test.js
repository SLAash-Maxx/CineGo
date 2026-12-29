const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
    validateSeatHoldInput
} = require("../../utils/seatHoldValidation");

describe("Seat Hold Input Validation", () => {

    const showtimeId = new mongoose.Types.ObjectId().toString();
    const seat1 = new mongoose.Types.ObjectId().toString();
    const seat2 = new mongoose.Types.ObjectId().toString();

    it("should accept a valid seat selection", () => {
        const result = validateSeatHoldInput({
            showtimeId,
            seatIds: [seat1, seat2]
        });

        assert.equal(result.success, true);
        assert.deepEqual(result.data.seatIds, [seat1, seat2]);
    });

    it("should accept a single seat", () => {
        const result = validateSeatHoldInput({
            showtimeId,
            seatIds: [seat1]
        });

        assert.equal(result.success, true);
    });

    it("should reject an invalid showtime ID", () => {
        const result = validateSeatHoldInput({
            showtimeId: "invalid",
            seatIds: [seat1]
        });

        assert.equal(result.success, false);
        assert.equal(result.statusCode, 400);
    });

    it("should reject a missing showtime ID", () => {
        const result = validateSeatHoldInput({
            seatIds: [seat1]
        });

        assert.equal(result.success, false);
        assert.equal(result.statusCode, 400);
    });

    it("should reject an empty seat selection", () => {
        const result = validateSeatHoldInput({
            showtimeId,
            seatIds: []
        });

        assert.equal(result.success, false);
        assert.equal(result.statusCode, 400);
    });

    it("should reject missing seat IDs", () => {
        const result = validateSeatHoldInput({
            showtimeId
        });

        assert.equal(result.success, false);
        assert.equal(result.statusCode, 400);
    });

    it("should reject an invalid seat ID", () => {
        const result = validateSeatHoldInput({
            showtimeId,
            seatIds: [seat1, "invalid-seat"]
        });

        assert.equal(result.success, false);
        assert.equal(result.statusCode, 400);
    });

    it("should reject duplicate seat IDs", () => {
        const result = validateSeatHoldInput({
            showtimeId,
            seatIds: [seat1, seat1]
        });

        assert.equal(result.success, false);
        assert.equal(
            result.message,
            "Duplicate seat selection is not allowed"
        );
    });

    it("should reject duplicate IDs with different letter cases", () => {
        const id = "507f1f77bcf86cd799439011";

        const result = validateSeatHoldInput({
            showtimeId,
            seatIds: [id, id.toUpperCase()]
        });

        assert.equal(result.success, false);
        assert.equal(result.statusCode, 400);
    });

    it("should reject a missing request body", () => {
        const result = validateSeatHoldInput(undefined);

        assert.equal(result.success, false);
        assert.equal(result.statusCode, 400);
    });

});