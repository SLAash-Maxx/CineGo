const assert = require("node:assert/strict");
const express = require("express");
const request = require("supertest");
const mongoose = require("mongoose");

const {
    createBookingRoutes
} = require("../../routes/bookingRoutes");

const {
    createBookingService,
    BookingError
} = require("../../services/bookingService");

describe("Booking API Integration", function () {

    const userId = new mongoose.Types.ObjectId().toString();
    const showtimeId = new mongoose.Types.ObjectId().toString();
    const hallId = new mongoose.Types.ObjectId().toString();
    const seatId = new mongoose.Types.ObjectId().toString();

    let app;
    let showtime;
    let seats;
    let reservationConflict;
    let reservationCalls;

    beforeEach(function () {

        showtime = {
            _id: showtimeId,
            hallId,
            ticketPrice: 1500,
            status: "scheduled",
            startTime: new Date(Date.now() + 3600000)
        };

        seats = [
            {
                _id: seatId,
                hallId,
                status: "active"
            }
        ];

        reservationConflict = false;
        reservationCalls = 0;

        const bookingService = createBookingService({

            findShowtime: async (id) => {
                return id === showtimeId ? showtime : null;
            },

            findSeats: async (ids) => {
                return seats.filter(
                    seat => ids.includes(seat._id)
                );
            },

            reserveAndCreateBooking: async (data) => {
                reservationCalls++;

                if (reservationConflict) {
                    throw new BookingError(
                        "Seat already reserved",
                        409
                    );
                }

                return {
                    _id: new mongoose.Types.ObjectId().toString(),
                    bookingReference: "CG-TEST-001",
                    ...data
                };
            }
        });

        const authenticate = (req, res, next) => {
            if (
                req.headers.authorization !==
                "Bearer test-token"
            ) {
                return res.status(401).json({
                    success: false,
                    message: "Authentication required",
                    errors: []
                });
            }

            req.user = { id: userId };

            next();
        };

        app = express();

        app.use(express.json());

        app.use(
            "/api/bookings",
            createBookingRoutes({
                bookingService,
                authenticate
            })
        );
    });

    it("should create a booking successfully", async function () {
        const response = await request(app)
            .post("/api/bookings")
            .set("Authorization", "Bearer test-token")
            .send({
                showtimeId,
                seatIds: [seatId]
            });

        assert.equal(response.status, 201);
        assert.equal(response.body.success, true);
        assert.equal(response.body.data.userId, userId);
        assert.equal(response.body.data.totalAmount, 1500);
        assert.equal(response.body.data.bookingStatus, "pending");
        assert.equal(reservationCalls, 1);
    });

    it("should reject unauthenticated requests", async function () {
        const response = await request(app)
            .post("/api/bookings")
            .send({
                showtimeId,
                seatIds: [seatId]
            });

        assert.equal(response.status, 401);
        assert.equal(response.body.success, false);
        assert.equal(reservationCalls, 0);
    });

    it("should reject invalid authentication tokens", async function () {
        const response = await request(app)
            .post("/api/bookings")
            .set("Authorization", "Bearer invalid-token")
            .send({
                showtimeId,
                seatIds: [seatId]
            });

        assert.equal(response.status, 401);
        assert.equal(reservationCalls, 0);
    });

    it("should reject bookings without selected seats", async function () {
        const response = await request(app)
            .post("/api/bookings")
            .set("Authorization", "Bearer test-token")
            .send({
                showtimeId,
                seatIds: []
            });

        assert.equal(response.status, 400);
        assert.equal(response.body.success, false);
        assert.equal(reservationCalls, 0);
    });

    it("should reject duplicate seats", async function () {
        const response = await request(app)
            .post("/api/bookings")
            .set("Authorization", "Bearer test-token")
            .send({
                showtimeId,
                seatIds: [seatId, seatId]
            });

        assert.equal(response.status, 400);
        assert.equal(reservationCalls, 0);
    });

    it("should return 404 for a missing showtime", async function () {
        showtime = null;

        const response = await request(app)
            .post("/api/bookings")
            .set("Authorization", "Bearer test-token")
            .send({
                showtimeId,
                seatIds: [seatId]
            });

        assert.equal(response.status, 404);
        assert.equal(reservationCalls, 0);
    });

    it("should reject cancelled showtimes", async function () {
        showtime.status = "cancelled";

        const response = await request(app)
            .post("/api/bookings")
            .set("Authorization", "Bearer test-token")
            .send({
                showtimeId,
                seatIds: [seatId]
            });

        assert.equal(response.status, 409);
        assert.equal(reservationCalls, 0);
    });

    it("should reject unavailable seats", async function () {
        seats[0].status = "unavailable";

        const response = await request(app)
            .post("/api/bookings")
            .set("Authorization", "Bearer test-token")
            .send({
                showtimeId,
                seatIds: [seatId]
            });

        assert.equal(response.status, 409);
        assert.equal(reservationCalls, 0);
    });

    it("should handle seat reservation conflicts", async function () {
        reservationConflict = true;

        const response = await request(app)
            .post("/api/bookings")
            .set("Authorization", "Bearer test-token")
            .send({
                showtimeId,
                seatIds: [seatId]
            });

        assert.equal(response.status, 409);
        assert.equal(response.body.success, false);
        assert.equal(reservationCalls, 1);
    });

    it("should ignore client supplied prices and user IDs", async function () {
        const response = await request(app)
            .post("/api/bookings")
            .set("Authorization", "Bearer test-token")
            .send({
                showtimeId,
                seatIds: [seatId],
                totalAmount: 1,
                userId: new mongoose.Types.ObjectId().toString(),
                paymentStatus: "paid",
                bookingStatus: "confirmed"
            });

        assert.equal(response.status, 201);
        assert.equal(response.body.data.totalAmount, 1500);
        assert.equal(response.body.data.userId, userId);
        assert.equal(response.body.data.paymentStatus, "pending");
        assert.equal(response.body.data.bookingStatus, "pending");
    });
});