const assert = require("node:assert/strict");
const express = require("express");
const request = require("supertest");
const mongoose = require("mongoose");

const {
    createBookingService,
    BookingError
} = require("../../services/bookingService");

const {
    createBookingRoutes
} = require("../../routes/bookingRoutes");

describe("Booking Payment API Integration", function () {

    const userId = new mongoose.Types.ObjectId().toString();
    const otherUserId = new mongoose.Types.ObjectId().toString();
    const bookingId = new mongoose.Types.ObjectId().toString();
    const showtimeId = new mongoose.Types.ObjectId().toString();

    const endpoint = `/api/bookings/${bookingId}/payment`;

    let app;
    let booking;
    let showtime;
    let enabled;
    let updateCalls;
    let updateError;
    let events;
    let socketFailure;

    beforeEach(function () {

        enabled = true;
        updateCalls = [];
        events = [];
        updateError = null;
        socketFailure = false;

        booking = {
            _id: bookingId,
            userId,
            showtimeId,
            totalAmount: 3000,
            bookingStatus: "pending",
            paymentStatus: "pending",
            expiresAt: new Date(Date.now() + 600000),
            deletedAt: null
        };

        showtime = {
            _id: showtimeId,
            status: "scheduled",
            startTime: new Date(Date.now() + 86400000)
        };

        const bookingService = createBookingService({

            isSimulatedPaymentEnabled: () => enabled,

            findBookingById: async () => booking,

            findShowtime: async () => showtime,

            updateBookingRecord: async (data) => {

                updateCalls.push(data);

                if (updateError) {
                    throw updateError;
                }

                booking = {
                    ...booking,
                    bookingStatus: data.bookingStatus,
                    paymentStatus: data.paymentStatus,
                    expiresAt: null
                };

                return booking;
            }
        });

        const authenticate = (req, res, next) => {

            const authorization = req.headers.authorization;

            const users = {
                "Bearer owner-token": {
                    id: userId,
                    role: "customer"
                },
                "Bearer other-token": {
                    id: otherUserId,
                    role: "customer"
                },
                "Bearer admin-token": {
                    id: otherUserId,
                    role: "admin"
                }
            };

            if (!Object.hasOwn(users, authorization)) {
                return res.status(401).json({
                    success: false,
                    message: "Authentication required",
                    errors: []
                });
            }

            req.user = users[authorization];

            return next();
        };

        app = express();

        app.use(express.json());

        app.set("io", {
            to(room) {
                return {
                    emit(event, payload) {

                        if (socketFailure) {
                            throw new Error(
                                "Simulated socket failure"
                            );
                        }

                        events.push({
                            room,
                            event,
                            payload
                        });
                    }
                };
            }
        });

        app.use(
            "/api/bookings",
            createBookingRoutes({
                bookingService,
                authenticate
            })
        );
    });

    function pay(token = "owner-token", body = {}) {

        return request(app)
            .post(endpoint)
            .set("Authorization", `Bearer ${token}`)
            .send(body);
    }

    async function expectFailure(status, token = "owner-token") {

        const response = await pay(token);

        assert.equal(response.status, status);
        assert.equal(response.body.success, false);
        assert.equal(updateCalls.length, 0);
        assert.equal(events.length, 0);
    }

    it("should complete a simulated payment", async function () {

        const response = await pay();

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.equal(response.body.data._id, bookingId);
        assert.equal(response.body.data.totalAmount, 3000);
        assert.equal(response.body.data.bookingStatus, "confirmed");
        assert.equal(response.body.data.paymentStatus, "paid");
        assert.equal(updateCalls.length, 1);
    });

    it("should reject requests without authentication", async function () {

        const response = await request(app)
            .post(endpoint)
            .send({});

        assert.equal(response.status, 401);
        assert.equal(updateCalls.length, 0);
        assert.equal(events.length, 0);
    });

    it("should reject invalid authentication tokens", async function () {
        await expectFailure(401, "invalid-token");
    });

    it("should reject payments when simulation is disabled", async function () {

        enabled = false;

        await expectFailure(403);
    });

    it("should reject payment by another customer", async function () {
        await expectFailure(403, "other-token");
    });

    it("should reject payment by a non-owner administrator", async function () {
        await expectFailure(403, "admin-token");
    });

    it("should reject invalid booking IDs", async function () {

        const response = await request(app)
            .post("/api/bookings/invalid/payment")
            .set("Authorization", "Bearer owner-token")
            .send({});

        assert.equal(response.status, 400);
        assert.equal(updateCalls.length, 0);
        assert.equal(events.length, 0);
    });

    it("should return 404 for missing bookings", async function () {

        booking = null;

        await expectFailure(404);
    });

    it("should reject expired bookings", async function () {

        booking.expiresAt = new Date(Date.now() - 1000);

        await expectFailure(409);
    });

    it("should reject cancelled bookings", async function () {

        booking.bookingStatus = "cancelled";

        await expectFailure(409);
    });

    it("should reject already paid bookings", async function () {

        booking.paymentStatus = "paid";

        await expectFailure(409);
    });

    it("should reject unavailable showtimes", async function () {

        showtime.status = "cancelled";

        await expectFailure(409);
    });

    it("should ignore forged payment amounts and status fields", async function () {

        const response = await pay("owner-token", {
            totalAmount: 1,
            paymentStatus: "refunded",
            bookingStatus: "cancelled",
            userId: otherUserId,
            role: "admin"
        });

        assert.equal(response.status, 200);
        assert.equal(response.body.data.totalAmount, 3000);
        assert.equal(response.body.data.userId, userId);
        assert.equal(response.body.data.bookingStatus, "confirmed");
        assert.equal(response.body.data.paymentStatus, "paid");

        assert.equal(
            updateCalls[0].expectedUserId,
            userId
        );

        assert.equal(
            Object.hasOwn(updateCalls[0], "totalAmount"),
            false
        );
    });

    it("should reject forged ownership in the request body", async function () {

        const response = await pay("other-token", {
            userId,
            role: "admin"
        });

        assert.equal(response.status, 403);
        assert.equal(updateCalls.length, 0);
        assert.equal(events.length, 0);
    });

    it("should reject repeated payment requests", async function () {

        const first = await pay();
        const second = await pay();

        assert.equal(first.status, 200);
        assert.equal(second.status, 409);
        assert.equal(updateCalls.length, 1);
    });

    it("should broadcast successful booking confirmation", async function () {

        const response = await pay();

        assert.equal(response.status, 200);
        assert.equal(events.length, 2);

        assert.deepEqual(
            events.map((item) => item.event),
            [
                "booking:confirmed",
                "seats:updated"
            ]
        );

        assert.equal(
            events[0].payload.showtimeId,
            showtimeId
        );

        assert.equal(
            events[1].payload.reason,
            "booking-confirmed"
        );
    });

    it("should not broadcast when the repository rejects payment", async function () {

        updateError = new BookingError(
            "Booking state has changed",
            409
        );

        const response = await pay();

        assert.equal(response.status, 409);
        assert.equal(updateCalls.length, 1);
        assert.equal(events.length, 0);
        assert.equal(booking.bookingStatus, "pending");
        assert.equal(booking.paymentStatus, "pending");
    });

    it("should hide unexpected database errors", async function () {

        updateError = new Error(
            "Private database connection details"
        );

        const response = await pay();

        assert.equal(response.status, 500);
        assert.equal(response.body.success, false);
        assert.equal(
            response.body.message,
            "Internal server error"
        );

        assert.equal(
            JSON.stringify(response.body).includes(
                "Private database connection details"
            ),
            false
        );

        assert.equal(events.length, 0);
    });

    it("should hide internal BookingError messages", async function () {

        updateError = new BookingError(
            "Private transaction failure",
            500
        );

        const response = await pay();

        assert.equal(response.status, 500);
        assert.equal(
            response.body.message,
            "Internal server error"
        );

        assert.equal(events.length, 0);
    });

    it("should preserve successful payments when broadcasting fails", async function () {

        socketFailure = true;

        const response = await pay();

        assert.equal(response.status, 200);
        assert.equal(response.body.data.paymentStatus, "paid");
        assert.equal(booking.bookingStatus, "confirmed");
        assert.equal(updateCalls.length, 1);
    });
});