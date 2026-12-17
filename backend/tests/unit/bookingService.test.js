const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
    createBookingService,
    BookingError
} = require("../../services/bookingService");

describe("Booking Creation Service", function () {
    const userId = new mongoose.Types.ObjectId().toString();
    const showtimeId = new mongoose.Types.ObjectId().toString();
    const hallId = new mongoose.Types.ObjectId().toString();
    const seatId = new mongoose.Types.ObjectId().toString();

    let service;
    let showtime;
    let seats;

    beforeEach(function () {
        showtime = {
            _id: showtimeId,
            hallId,
            ticketPrice: 1500,
            status: "scheduled",
            startTime: new Date(Date.now() + 86400000)
        };

        seats = [
            {
                _id: seatId,
                hallId,
                status: "active"
            }
        ];

        service = createBookingService({
            findShowtime: async () => showtime,
            findSeats: async () => seats,
            reserveAndCreateBooking: async (data) => data
        });
    });

    it("should prepare a valid booking", async function () {
        const booking = await service.createBooking(userId, {
            showtimeId,
            seatIds: [seatId]
        });

        assert.equal(booking.userId, userId);
        assert.equal(booking.showtimeId, showtimeId);
        assert.deepEqual(booking.seatIds, [seatId]);
        assert.equal(booking.totalAmount, 1500);
        assert.equal(booking.bookingStatus, "pending");
        assert.equal(booking.paymentStatus, "pending");
    });

    it("should reject an unauthenticated user", async function () {
        await assert.rejects(
            service.createBooking(null, {
                showtimeId,
                seatIds: [seatId]
            }),
            { name: "BookingError", statusCode: 401 }
        );
    });

    it("should reject invalid booking data", async function () {
        await assert.rejects(
            service.createBooking(userId, {
                showtimeId,
                seatIds: []
            }),
            { name: "BookingError", statusCode: 400 }
        );
    });

    it("should reject a missing showtime", async function () {
        showtime = null;

        await assert.rejects(
            service.createBooking(userId, {
                showtimeId,
                seatIds: [seatId]
            }),
            { name: "BookingError", statusCode: 404 }
        );
    });

    it("should reject a cancelled showtime", async function () {
        showtime.status = "cancelled";

        await assert.rejects(
            service.createBooking(userId, {
                showtimeId,
                seatIds: [seatId]
            }),
            { name: "BookingError", statusCode: 409 }
        );
    });

    it("should reject a past showtime", async function () {
        showtime.startTime = new Date(Date.now() - 86400000);

        await assert.rejects(
            service.createBooking(userId, {
                showtimeId,
                seatIds: [seatId]
            }),
            { name: "BookingError", statusCode: 409 }
        );
    });

    it("should reject a missing seat", async function () {
        seats = [];

        await assert.rejects(
            service.createBooking(userId, {
                showtimeId,
                seatIds: [seatId]
            }),
            { name: "BookingError", statusCode: 409 }
        );
    });

    it("should reject an inactive seat", async function () {
        seats[0].status = "unavailable";

        await assert.rejects(
            service.createBooking(userId, {
                showtimeId,
                seatIds: [seatId]
            }),
            { name: "BookingError", statusCode: 409 }
        );
    });

    it("should reject seats from another hall", async function () {
        seats[0].hallId = new mongoose.Types.ObjectId().toString();

        await assert.rejects(
            service.createBooking(userId, {
                showtimeId,
                seatIds: [seatId]
            }),
            { name: "BookingError", statusCode: 409 }
        );
    });

    it("should calculate the total for multiple seats", async function () {
        const secondSeatId = new mongoose.Types.ObjectId().toString();

        seats.push({
            _id: secondSeatId,
            hallId,
            status: "active"
        });

        const booking = await service.createBooking(userId, {
            showtimeId,
            seatIds: [seatId, secondSeatId]
        });

        assert.equal(booking.totalAmount, 3000);
    });

    it("should ignore a client supplied total amount", async function () {
        const booking = await service.createBooking(userId, {
            showtimeId,
            seatIds: [seatId],
            totalAmount: 1
        });

        assert.equal(booking.totalAmount, 1500);
    });

    it("should reject an invalid ticket price", async function () {
        showtime.ticketPrice = -500;

        await assert.rejects(
            service.createBooking(userId, {
                showtimeId,
                seatIds: [seatId]
            }),
            { name: "BookingError", statusCode: 500 }
        );
    });

    it("should propagate seat reservation conflicts", async function () {
        service = createBookingService({
            findShowtime: async () => showtime,
            findSeats: async () => seats,
            reserveAndCreateBooking: async () => {
                throw new BookingError("Seat already reserved", 409);
            }
        });

        await assert.rejects(
            service.createBooking(userId, {
                showtimeId,
                seatIds: [seatId]
            }),
            { name: "BookingError", statusCode: 409 }
        );
    });
});