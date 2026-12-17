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

describe("Admin Booking API Integration", function () {

    const adminId = new mongoose.Types.ObjectId().toString();
    const customerId = new mongoose.Types.ObjectId().toString();
    const bookingId = new mongoose.Types.ObjectId().toString();

    const endpoint = "/api/bookings";

    let app;
    let booking;
    let bookings;
    let deleteCalls;

    beforeEach(function () {

        deleteCalls = 0;

        booking = {
            _id: bookingId,
            userId: customerId,
            totalAmount: 1500,
            bookingStatus: "cancelled",
            paymentStatus: "refunded",
            deletedAt: null
        };

        bookings = [booking];

        const authenticate = (req, res, next) => {

            const token = req.headers.authorization;

            if (token === "Bearer admin-token") {

                req.user = {
                    id: adminId,
                    role: "admin"
                };

                return next();
            }

            if (token === "Bearer customer-token") {

                req.user = {
                    id: customerId,
                    role: "customer"
                };

                return next();
            }

            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        };

        const bookingService = createBookingService({

            findAllBookings: async () => bookings,

            findBookingById: async (id) => {
                return id === bookingId ? booking : null;
            },

            softDeleteBookingRecord: async (data) => {

                deleteCalls++;

                booking.deletedAt = data.deletedAt;

                return booking;
            }
        });

        app = express();

        app.use(express.json());

        app.use(
            endpoint,
            createBookingRoutes({
                bookingService,
                authenticate
            })
        );
    });

    it("should allow admins to retrieve all bookings", async function () {

        const response = await request(app)
            .get(endpoint)
            .set("Authorization", "Bearer admin-token");

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.equal(response.body.data.length, 1);
    });

    it("should return an empty booking list", async function () {

        bookings = [];

        const response = await request(app)
            .get(endpoint)
            .set("Authorization", "Bearer admin-token");

        assert.equal(response.status, 200);
        assert.deepEqual(response.body.data, []);
    });

    it("should reject unauthenticated booking list requests", async function () {

        const response = await request(app)
            .get(endpoint);

        assert.equal(response.status, 401);
    });

    it("should reject customer access to all bookings", async function () {

        const response = await request(app)
            .get(endpoint)
            .set("Authorization", "Bearer customer-token");

        assert.equal(response.status, 403);
    });

    it("should reject invalid authentication tokens", async function () {

        const response = await request(app)
            .get(endpoint)
            .set("Authorization", "Bearer invalid-token");

        assert.equal(response.status, 401);
    });

    it("should allow admins to soft delete cancelled bookings", async function () {

        const response = await request(app)
            .delete(`${endpoint}/${bookingId}`)
            .set("Authorization", "Bearer admin-token");

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.ok(response.body.data.deletedAt);
        assert.equal(deleteCalls, 1);
    });

    it("should preserve booking and payment information", async function () {

        const response = await request(app)
            .delete(`${endpoint}/${bookingId}`)
            .set("Authorization", "Bearer admin-token");

        assert.equal(response.status, 200);
        assert.equal(response.body.data._id, bookingId);
        assert.equal(response.body.data.totalAmount, 1500);
        assert.equal(response.body.data.paymentStatus, "refunded");
        assert.equal(response.body.data.bookingStatus, "cancelled");
    });

    it("should reject unauthenticated deletion requests", async function () {

        const response = await request(app)
            .delete(`${endpoint}/${bookingId}`);

        assert.equal(response.status, 401);
        assert.equal(deleteCalls, 0);
    });

    it("should reject customer deletion requests", async function () {

        const response = await request(app)
            .delete(`${endpoint}/${bookingId}`)
            .set("Authorization", "Bearer customer-token");

        assert.equal(response.status, 403);
        assert.equal(deleteCalls, 0);
    });

    it("should reject invalid booking IDs", async function () {

        const response = await request(app)
            .delete(`${endpoint}/invalid-id`)
            .set("Authorization", "Bearer admin-token");

        assert.equal(response.status, 400);
    });

    it("should return 404 for missing bookings", async function () {

        const missingId = new mongoose.Types.ObjectId().toString();

        const response = await request(app)
            .delete(`${endpoint}/${missingId}`)
            .set("Authorization", "Bearer admin-token");

        assert.equal(response.status, 404);
    });

    it("should reject deletion of pending bookings", async function () {

        booking.bookingStatus = "pending";

        const response = await request(app)
            .delete(`${endpoint}/${bookingId}`)
            .set("Authorization", "Bearer admin-token");

        assert.equal(response.status, 409);
        assert.equal(deleteCalls, 0);
    });

    it("should reject deletion of confirmed bookings", async function () {

        booking.bookingStatus = "confirmed";

        const response = await request(app)
            .delete(`${endpoint}/${bookingId}`)
            .set("Authorization", "Bearer admin-token");

        assert.equal(response.status, 409);
        assert.equal(deleteCalls, 0);
    });

    it("should reject deletion of already deleted bookings", async function () {

        booking.deletedAt = new Date();

        const response = await request(app)
            .delete(`${endpoint}/${bookingId}`)
            .set("Authorization", "Bearer admin-token");

        assert.equal(response.status, 409);
        assert.equal(deleteCalls, 0);
    });

    it("should reject deletion with unresolved paid status", async function () {

        booking.paymentStatus = "paid";

        const response = await request(app)
            .delete(`${endpoint}/${bookingId}`)
            .set("Authorization", "Bearer admin-token");

        assert.equal(response.status, 409);
        assert.equal(deleteCalls, 0);
    });
});