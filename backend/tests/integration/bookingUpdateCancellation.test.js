const assert = require("node:assert/strict");
const express = require("express");
const request = require("supertest");
const mongoose = require("mongoose");

const {
    createBookingRoutes
} = require("../../routes/bookingRoutes");

const {
    createBookingService
} = require("../../services/bookingService");

describe("Booking Cancellation and Update API", function () {

    const userId = new mongoose.Types.ObjectId().toString();
    const otherUserId = new mongoose.Types.ObjectId().toString();
    const adminId = new mongoose.Types.ObjectId().toString();
    const bookingId = new mongoose.Types.ObjectId().toString();
    const showtimeId = new mongoose.Types.ObjectId().toString();

    const endpoint = `/api/bookings/${bookingId}`;

    const validUpdate = {
        bookingStatus: "confirmed",
        paymentStatus: "paid"
    };

    let app;
    let booking;
    let showtime;

    beforeEach(function () {

        booking = {
            _id: bookingId,
            userId,
            showtimeId,
            totalAmount: 1500,
            bookingStatus: "pending",
            paymentStatus: "pending"
        };

        showtime = {
            _id: showtimeId,
            status: "scheduled",
            startTime: new Date(Date.now() + 3600000)
        };

        const authenticate = (req, res, next) => {

            const users = {
                "Bearer customer-token": {
                    id: userId,
                    role: "customer"
                },

                "Bearer other-token": {
                    id: otherUserId,
                    role: "customer"
                },

                "Bearer admin-token": {
                    id: adminId,
                    role: "admin"
                }
            };

            req.user = users[req.headers.authorization];

            if (!req.user) {
                return res.status(401).json({
                    success: false,
                    message: "Authentication required"
                });
            }

            next();
        };

        const bookingService = createBookingService({

            findBookingById: async (id) => {
                return id === bookingId ? booking : null;
            },

            findShowtime: async () => showtime,

            cancelBookingAndReleaseSeats: async (data) => {

                booking = {
                    ...booking,
                    bookingStatus: data.bookingStatus,
                    paymentStatus: data.paymentStatus
                };

                return booking;
            },

            updateBookingRecord: async (data) => {

                booking = {
                    ...booking,
                    bookingStatus: data.bookingStatus,
                    paymentStatus: data.paymentStatus
                };

                return booking;
            }
        });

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

    it("should allow customers to cancel their own bookings", async function () {

        const response = await request(app)
            .patch(`${endpoint}/cancel`)
            .set("Authorization", "Bearer customer-token");

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.equal(
            response.body.data.bookingStatus,
            "cancelled"
        );
    });

    it("should mark paid bookings as refunded", async function () {

        booking.bookingStatus = "confirmed";
        booking.paymentStatus = "paid";

        const response = await request(app)
            .patch(`${endpoint}/cancel`)
            .set("Authorization", "Bearer customer-token");

        assert.equal(response.status, 200);
        assert.equal(
            response.body.data.paymentStatus,
            "refunded"
        );
    });

    it("should reject unauthenticated cancellation", async function () {

        const response = await request(app)
            .patch(`${endpoint}/cancel`);

        assert.equal(response.status, 401);
    });

    it("should reject cancellation by another customer", async function () {

        const response = await request(app)
            .patch(`${endpoint}/cancel`)
            .set("Authorization", "Bearer other-token");

        assert.equal(response.status, 403);
        assert.equal(booking.bookingStatus, "pending");
    });

    it("should allow admins to cancel bookings", async function () {

        const response = await request(app)
            .patch(`${endpoint}/cancel`)
            .set("Authorization", "Bearer admin-token");

        assert.equal(response.status, 200);
        assert.equal(
            response.body.data.bookingStatus,
            "cancelled"
        );
    });

    for (const role of ["customer", "admin"]) {
        it(`should reject checked-in cancellation by ${role}`, async function () {
            booking.bookingStatus = "confirmed";
            booking.paymentStatus = "paid";
            booking.checkInStatus = "checked_in";

            const originalBooking = { ...booking };

            const response = await request(app)
                .patch(`${endpoint}/cancel`)
                .set("Authorization", `Bearer ${role}-token`);

            assert.equal(response.status, 409);
            assert.equal(response.body.success, false);
            assert.match(
                response.body.message,
                /checked-in bookings cannot be cancelled/i
            );

            assert.deepEqual(booking, originalBooking);
        });
    }

    it("should allow cancellation before ticket check-in", async function () {
        booking.bookingStatus = "confirmed";
        booking.paymentStatus = "paid";
        booking.checkInStatus = "not_checked_in";

        const response = await request(app)
            .patch(`${endpoint}/cancel`)
            .set("Authorization", "Bearer customer-token");

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.equal(booking.bookingStatus, "cancelled");
        assert.equal(booking.paymentStatus, "refunded");
        assert.equal(booking.checkInStatus, "not_checked_in");
    });
        it("should reject already cancelled bookings", async function () {
        booking.bookingStatus = "cancelled";

        const response = await request(app)
            .patch(`${endpoint}/cancel`)
            .set("Authorization", "Bearer customer-token");

        assert.equal(response.status, 409);
    });

    it("should reject cancellation after showtime starts", async function () {

        showtime.startTime = new Date(Date.now() - 3600000);

        const response = await request(app)
            .patch(`${endpoint}/cancel`)
            .set("Authorization", "Bearer customer-token");

        assert.equal(response.status, 409);
    });

    it("should allow admins to confirm pending bookings", async function () {

        const response = await request(app)
            .put(endpoint)
            .set("Authorization", "Bearer admin-token")
            .send(validUpdate);

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);

        assert.equal(
            response.body.data.bookingStatus,
            "confirmed"
        );

        assert.equal(
            response.body.data.paymentStatus,
            "paid"
        );
    });

    it("should reject unauthenticated booking updates", async function () {

        const response = await request(app)
            .put(endpoint)
            .send(validUpdate);

        assert.equal(response.status, 401);
    });

    it("should reject booking updates by customers", async function () {

        const response = await request(app)
            .put(endpoint)
            .set("Authorization", "Bearer customer-token")
            .send(validUpdate);

        assert.equal(response.status, 403);
        assert.equal(booking.bookingStatus, "pending");
    });

    it("should reject unauthorized price modifications", async function () {

        const response = await request(app)
            .put(endpoint)
            .set("Authorization", "Bearer admin-token")
            .send({
                ...validUpdate,
                totalAmount: 1
            });

        assert.equal(response.status, 400);
        assert.equal(booking.totalAmount, 1500);
    });

    it("should reject invalid booking status transitions", async function () {

        const response = await request(app)
            .put(endpoint)
            .set("Authorization", "Bearer admin-token")
            .send({
                bookingStatus: "confirmed",
                paymentStatus: "failed"
            });

        assert.equal(response.status, 400);
    });

    it("should reject updates for cancelled bookings", async function () {

        booking.bookingStatus = "cancelled";

        const response = await request(app)
            .put(endpoint)
            .set("Authorization", "Bearer admin-token")
            .send(validUpdate);

        assert.equal(response.status, 409);
    });

    it("should return 404 when the booking does not exist", async function () {

        const missingId = new mongoose.Types.ObjectId().toString();

        const response = await request(app)
            .put(`/api/bookings/${missingId}`)
            .set("Authorization", "Bearer admin-token")
            .send(validUpdate);

        assert.equal(response.status, 404);
    });
});