const assert = require("node:assert/strict");
const express = require("express");
const request = require("supertest");
const mongoose = require("mongoose");

const {
    createBookingService
} = require("../../services/bookingService");

const {
    createBookingRoutes
} = require("../../routes/bookingRoutes");

describe("Booking Retrieval API", function () {

    const userId = new mongoose.Types.ObjectId().toString();
    const otherUserId = new mongoose.Types.ObjectId().toString();
    const bookingId = new mongoose.Types.ObjectId().toString();

    let app;
    let booking;

    beforeEach(function () {

        booking = {
            _id: bookingId,
            userId,
            totalAmount: 1500,
            bookingStatus: "confirmed",
            paymentStatus: "paid"
        };

        const bookingService = createBookingService({

            findBookingById: async (id) => {
                return id === bookingId ? booking : null;
            },

            findBookingsByUser: async (id) => {
                return id === userId ? [booking] : [];
            }
        });

        const authenticate = (req, res, next) => {

            const token = req.headers.authorization;

            if (token === "Bearer customer-token") {
                req.user = {
                    id: userId,
                    role: "customer"
                };

            } else if (token === "Bearer other-token") {
                req.user = {
                    id: otherUserId,
                    role: "customer"
                };

            } else if (token === "Bearer admin-token") {
                req.user = {
                    id: otherUserId,
                    role: "admin"
                };

            } else {
                return res.status(401).json({
                    success: false,
                    message: "Authentication required"
                });
            }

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

    it("should return customer booking history", async function () {

        const response = await request(app)
            .get("/api/bookings/my")
            .set("Authorization", "Bearer customer-token");

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.deepEqual(response.body.data, [booking]);
    });

    it("should return empty booking history", async function () {

        const response = await request(app)
            .get("/api/bookings/my")
            .set("Authorization", "Bearer other-token");

        assert.equal(response.status, 200);
        assert.deepEqual(response.body.data, []);
    });

    it("should reject unauthenticated history requests", async function () {

        const response = await request(app)
            .get("/api/bookings/my");

        assert.equal(response.status, 401);
    });

    it("should return booking details to the owner", async function () {

        const response = await request(app)
            .get(`/api/bookings/${bookingId}`)
            .set("Authorization", "Bearer customer-token");

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.deepEqual(response.body.data, booking);
    });

    it("should prevent access to another user's booking", async function () {

        const response = await request(app)
            .get(`/api/bookings/${bookingId}`)
            .set("Authorization", "Bearer other-token");

        assert.equal(response.status, 403);
        assert.equal(response.body.success, false);
    });

    it("should allow admins to view booking details", async function () {

        const response = await request(app)
            .get(`/api/bookings/${bookingId}`)
            .set("Authorization", "Bearer admin-token");

        assert.equal(response.status, 200);
        assert.deepEqual(response.body.data, booking);
    });

    it("should reject unauthenticated booking details requests", async function () {

        const response = await request(app)
            .get(`/api/bookings/${bookingId}`);

        assert.equal(response.status, 401);
    });

    it("should reject invalid authentication tokens", async function () {

        const response = await request(app)
            .get("/api/bookings/my")
            .set("Authorization", "Bearer invalid-token");

        assert.equal(response.status, 401);
    });

    it("should reject invalid booking IDs", async function () {

        const response = await request(app)
            .get("/api/bookings/invalid-id")
            .set("Authorization", "Bearer customer-token");

        assert.equal(response.status, 400);
    });

    it("should return 404 for missing bookings", async function () {

        const missingId = new mongoose.Types.ObjectId().toString();

        const response = await request(app)
            .get(`/api/bookings/${missingId}`)
            .set("Authorization", "Bearer customer-token");

        assert.equal(response.status, 404);
    });
});