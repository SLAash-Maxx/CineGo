const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const SeatReservation = require("../../models/SeatReservation");

describe("Seat Reservation Model Validation", () => {

    function validReservation() {
        return {
            showtimeId: new mongoose.Types.ObjectId(),
            seatId: new mongoose.Types.ObjectId(),
            userId: new mongoose.Types.ObjectId(),
            status: "held",
            expiresAt: new Date(Date.now() + 300000)
        };
    }

    it("should accept a valid seat reservation", async () => {
        const reservation = new SeatReservation(validReservation());

        await reservation.validate();

        assert.equal(reservation.status, "held");
    });

    it("should require a showtime ID", async () => {
        const data = validReservation();
        delete data.showtimeId;

        const reservation = new SeatReservation(data);

        await assert.rejects(
            reservation.validate(),
            (error) => Boolean(error.errors?.showtimeId)
        );
    });

    it("should require a seat ID", async () => {
        const data = validReservation();
        delete data.seatId;

        const reservation = new SeatReservation(data);

        await assert.rejects(
            reservation.validate(),
            (error) => Boolean(error.errors?.seatId)
        );
    });

    it("should require a user ID", async () => {
        const data = validReservation();
        delete data.userId;

        const reservation = new SeatReservation(data);

        await assert.rejects(
            reservation.validate(),
            (error) => Boolean(error.errors?.userId)
        );
    });

    it("should reject an invalid reservation status", async () => {
        const data = validReservation();
        data.status = "invalid";

        const reservation = new SeatReservation(data);

        await assert.rejects(
            reservation.validate(),
            (error) => Boolean(error.errors?.status)
        );
    });

    it("should accept a booked reservation", async () => {
        const data = validReservation();
        data.status = "booked";
        data.bookingId = new mongoose.Types.ObjectId();
        data.expiresAt = null;

        const reservation = new SeatReservation(data);

        await reservation.validate();

        assert.equal(reservation.status, "booked");
    });

    it("should default the status to held", async () => {
        const data = validReservation();
        delete data.status;

        const reservation = new SeatReservation(data);

        await reservation.validate();

        assert.equal(reservation.status, "held");
    });

    it("should reject an invalid seat ID", async () => {
        const data = validReservation();
        data.seatId = "invalid-id";

        const reservation = new SeatReservation(data);

        await assert.rejects(
            reservation.validate(),
            (error) => Boolean(error.errors?.seatId)
        );
    });

});