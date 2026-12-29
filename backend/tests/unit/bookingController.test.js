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
    let emittedEvents;

    beforeEach(function () {
        emittedEvents = [];
        req = {
            user: { id: userId },
            body: {
                showtimeId,
                seatIds: [seatId]
            }
        };

        req.app = {
            get(name) {

                assert.equal(name, "io");

                return {
                    to(room) {

                        return {
                            emit(event, payload) {

                                emittedEvents.push({
                                    room,
                                    event,
                                    payload
                                });
                            }
                        };
                    }
                };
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

    describe("Real-time booking notifications", function () {

        function assertNotifications(action, reason) {

            assert.deepEqual(emittedEvents, [
                {
                    room: `showtime:${showtimeId}`,
                    event: `booking:${action}`,
                    payload: {
                        showtimeId,
                        action
                    }
                },
                {
                    room: `showtime:${showtimeId}`,
                    event: "seats:updated",
                    payload: {
                        showtimeId,
                        reason
                    }
                }
            ]);
        }

        it("should broadcast after successful booking creation", async function () {

            await controller.createBooking(req, res);

            assert.equal(res.statusCode, 201);

            assertNotifications(
                "created",
                "booking-created"
            );
        });

        it("should broadcast after successful booking confirmation", async function () {

            req.user.role = "admin";

            req.params = {
                id: new mongoose.Types.ObjectId().toString()
            };

            req.body = {
                bookingStatus: "confirmed",
                paymentStatus: "paid"
            };

            controller = createBookingController({
                updateBooking: async () => ({
                    showtimeId,
                    bookingStatus: "confirmed",
                    paymentStatus: "paid"
                })
            });

            await controller.updateBooking(req, res);

            assert.equal(res.statusCode, 200);

            assertNotifications(
                "confirmed",
                "booking-confirmed"
            );
        });

        it("should broadcast after successful booking cancellation", async function () {

            req.params = {
                id: new mongoose.Types.ObjectId().toString()
            };

            controller = createBookingController({
                cancelBooking: async () => ({
                    showtimeId,
                    bookingStatus: "cancelled"
                })
            });

            await controller.cancelBooking(req, res);

            assert.equal(res.statusCode, 200);

            assertNotifications(
                "cancelled",
                "release"
            );
        });

        it("should not broadcast when booking creation fails", async function () {

            controller = createBookingController({
                createBooking: async () => {

                    throw new BookingError(
                        "Seat already reserved",
                        409
                    );
                }
            });

            await controller.createBooking(req, res);

            assert.equal(res.statusCode, 409);
            assert.equal(emittedEvents.length, 0);
        });

        it("should not broadcast when booking confirmation fails", async function () {

            req.user.role = "admin";

            req.params = {
                id: new mongoose.Types.ObjectId().toString()
            };

            controller = createBookingController({
                updateBooking: async () => {

                    throw new BookingError(
                        "Booking cannot be confirmed",
                        409
                    );
                }
            });

            await controller.updateBooking(req, res);

            assert.equal(res.statusCode, 409);
            assert.equal(emittedEvents.length, 0);
        });

        it("should not broadcast when booking cancellation fails", async function () {

            req.params = {
                id: new mongoose.Types.ObjectId().toString()
            };

            controller = createBookingController({
                cancelBooking: async () => {

                    throw new BookingError(
                        "Booking cannot be cancelled",
                        409
                    );
                }
            });

            await controller.cancelBooking(req, res);

            assert.equal(res.statusCode, 409);
            assert.equal(emittedEvents.length, 0);
        });

        it("should preserve successful booking response when socket broadcast fails", async function () {

            req.app.get = () => ({
                to() {
                    throw new Error(
                        "Simulated socket failure"
                    );
                }
            });

            await controller.createBooking(req, res);

            assert.equal(res.statusCode, 201);
            assert.equal(res.responseBody.success, true);
        });
    });
});