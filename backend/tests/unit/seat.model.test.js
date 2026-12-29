const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Seat = require("../../models/Seat");

describe("Seat model validation", () => {
    const validSeat = () => ({
        hallId: new mongoose.Types.ObjectId(),
        row: "A",
        seatNumber: 1,
        seatType: "standard",
        status: "active"
    });

    it("accepts a valid seat", async () => {
        const seat = new Seat(validSeat());

        await seat.validate();
    });

    it("requires a hall ID", async () => {
        const seat = new Seat({
            row: "A",
            seatNumber: 1
        });

        await assert.rejects(
            seat.validate(),
            (error) => Boolean(error.errors.hallId)
        );
    });

    it("rejects a seat type outside the agreed options", async () => {
        const seat = new Seat({
            ...validSeat(),
            seatType: "vip"
        });

        await assert.rejects(
            seat.validate(),
            (error) => Boolean(error.errors.seatType)
        );
    });

    it("rejects a decimal seat number", async () => {
        const seat = new Seat({
            ...validSeat(),
            seatNumber: 1.5
        });

        await assert.rejects(
            seat.validate(),
            (error) => Boolean(error.errors.seatNumber)
        );
    });
});