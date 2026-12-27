const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Booking = require("../../models/Booking");

describe("Booking Model", function () {

    const validData = () => ({
        userId: new mongoose.Types.ObjectId(),
        showtimeId: new mongoose.Types.ObjectId(),
        seatIds: [
            new mongoose.Types.ObjectId(),
            new mongoose.Types.ObjectId()
        ],
        totalAmount: 3000
    });

    it("should accept a valid booking", function () {
        const booking = new Booking(validData());

        assert.equal(booking.validateSync(), undefined);
    });

    it("should generate a booking reference", function () {
        const booking = new Booking(validData());

        assert.ok(booking.bookingReference.startsWith("CG-"));
    });

    it("should generate different booking references", function () {
        const first = new Booking(validData());
        const second = new Booking(validData());

        assert.notEqual(
            first.bookingReference,
            second.bookingReference
        );
    });

    it("should set default payment status to pending", function () {
        const booking = new Booking(validData());

        assert.equal(booking.paymentStatus, "pending");
    });

    it("should set default booking status to pending", function () {
        const booking = new Booking(validData());

        assert.equal(booking.bookingStatus, "pending");
    });

    it("should reject a missing user ID", function () {
        const booking = new Booking({
            ...validData(),
            userId: undefined
        });

        assert.ok(booking.validateSync().errors.userId);
    });

    it("should reject a missing showtime ID", function () {
        const booking = new Booking({
            ...validData(),
            showtimeId: undefined
        });

        assert.ok(booking.validateSync().errors.showtimeId);
    });

    it("should reject empty seat selection", function () {
        const booking = new Booking({
            ...validData(),
            seatIds: []
        });

        assert.ok(booking.validateSync().errors.seatIds);
    });

    it("should reject duplicate seats", function () {
        const seatId = new mongoose.Types.ObjectId();

        const booking = new Booking({
            ...validData(),
            seatIds: [seatId, seatId]
        });

        assert.ok(booking.validateSync().errors.seatIds);
    });

    it("should reject a negative total amount", function () {
        const booking = new Booking({
            ...validData(),
            totalAmount: -1000
        });

        assert.ok(booking.validateSync().errors.totalAmount);
    });

    it("should reject an invalid payment status", function () {
        const booking = new Booking({
            ...validData(),
            paymentStatus: "invalid"
        });

        assert.ok(booking.validateSync().errors.paymentStatus);
    });

    it("should reject an invalid booking status", function () {
        const booking = new Booking({
            ...validData(),
            bookingStatus: "invalid"
        });

        assert.ok(booking.validateSync().errors.bookingStatus);
    });

});