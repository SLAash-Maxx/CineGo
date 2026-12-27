const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
    createBookingController
} = require("../../controllers/bookingController");

const {
    BookingError
} = require("../../services/bookingService");

describe("Booking Controller", function () {
    const userId = new mongoose.Types.ObjectId().toString();
    const showtimeId = new mongoose.Types.ObjectId().toString();
    const seatId = new mongoose.Types.ObjectId().toString();

    let req;
    let res;
    let controller;

    beforeEach(function () {
        req = {
            user: { id: userId },
            body: {
                showtimeId,
                seatIds: [seatId]
            }
        };

        res = {
            statusCode: null,
            responseBody: null,

            status(code) {
                this.statusCode = code;
                return this;
            },

            json(data) {
                this.responseBody = data;
                return this;
            }
        };

        controller = createBookingController({
            createBooking: async (id, data) => ({
                userId: id,
                ...data,
                totalAmount: 1500,
                bookingStatus: "pending"
            })
        });
    });

    it("should return 201 for a successful booking", async function () {
        await controller.createBooking(req, res);

        assert.equal(res.statusCode, 201);
        assert.equal(res.responseBody.success, true);
        assert.equal(res.responseBody.data.userId, userId);
    });

    it("should support authenticated users with _id", async function () {
        req.user = { _id: userId };

        await controller.createBooking(req, res);

        assert.equal(res.statusCode, 201);
        assert.equal(res.responseBody.data.userId, userId);
    });

    it("should return 401 without authentication", async function () {
        delete req.user;

        await controller.createBooking(req, res);

        assert.equal(res.statusCode, 401);
        assert.equal(res.responseBody.success, false);
    });

    it("should return 400 for invalid booking data", async function () {
        controller = createBookingController({
            createBooking: async () => {
                throw new BookingError(
                    "Invalid booking request",
                    400,
                    ["At least one seat must be selected"]
                );
            }
        });

        await controller.createBooking(req, res);

        assert.equal(res.statusCode, 400);
        assert.equal(res.responseBody.success, false);
        assert.deepEqual(res.responseBody.errors, [
            "At least one seat must be selected"
        ]);
    });

    it("should return 404 when showtime is not found", async function () {
        controller = createBookingController({
            createBooking: async () => {
                throw new BookingError("Showtime not found", 404);
            }
        });

        await controller.createBooking(req, res);

        assert.equal(res.statusCode, 404);
        assert.equal(res.responseBody.success, false);
    });

    it("should return 409 for unavailable seats", async function () {
        controller = createBookingController({
            createBooking: async () => {
                throw new BookingError("Seat already reserved", 409);
            }
        });

        await controller.createBooking(req, res);

        assert.equal(res.statusCode, 409);
        assert.equal(res.responseBody.success, false);
    });

    it("should return a safe 500 response for unexpected errors", async function () {
        controller = createBookingController({
            createBooking: async () => {
                throw new Error("Database connection failed");
            }
        });

        await controller.createBooking(req, res);

        assert.equal(res.statusCode, 500);
        assert.equal(res.responseBody.success, false);
        assert.equal(
            res.responseBody.message,
            "Internal server error"
        );
    });
});