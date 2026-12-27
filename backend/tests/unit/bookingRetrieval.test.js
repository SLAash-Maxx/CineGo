const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
    createBookingService
} = require("../../services/bookingService");

describe("Booking Retrieval Service", function () {

    const userId = new mongoose.Types.ObjectId().toString();
    const otherUserId = new mongoose.Types.ObjectId().toString();
    const bookingId = new mongoose.Types.ObjectId().toString();

    let service;
    let booking;

    beforeEach(function () {
        booking = {
            _id: bookingId,
            userId,
            totalAmount: 1500,
            bookingStatus: "confirmed",
            paymentStatus: "paid"
        };

        service = createBookingService({

            findBookingById: async (id) => {
                return id === bookingId ? booking : null;
            },

            findBookingsByUser: async (id) => {
                return id === userId ? [booking] : [];
            }
        });
    });

    it("should allow customers to view their own booking", async function () {
        const result = await service.getBookingById(
            { id: userId, role: "customer" },
            bookingId
        );

        assert.deepEqual(result, booking);
    });

    it("should reject unauthenticated users", async function () {
        await assert.rejects(
            () => service.getBookingById(null, bookingId),
            { statusCode: 401 }
        );
    });

    it("should reject invalid booking IDs", async function () {
        await assert.rejects(
            () => service.getBookingById(
                { id: userId },
                "invalid-id"
            ),
            { statusCode: 400 }
        );
    });

    it("should return 404 for a missing booking", async function () {
        const missingId = new mongoose.Types.ObjectId().toString();

        await assert.rejects(
            () => service.getBookingById(
                { id: userId },
                missingId
            ),
            { statusCode: 404 }
        );
    });

    it("should prevent access to another customer's booking", async function () {
        await assert.rejects(
            () => service.getBookingById(
                { id: otherUserId, role: "customer" },
                bookingId
            ),
            { statusCode: 403 }
        );
    });

    it("should allow admins to view other users' bookings", async function () {
        const result = await service.getBookingById(
            { id: otherUserId, role: "admin" },
            bookingId
        );

        assert.deepEqual(result, booking);
    });

    it("should support authenticated users with _id", async function () {
        const result = await service.getBookingById(
            { _id: userId },
            bookingId
        );

        assert.deepEqual(result, booking);
    });

    it("should return the customer's booking history", async function () {
        const result = await service.getMyBookings(userId);

        assert.deepEqual(result, [booking]);
    });

    it("should return an empty history for users without bookings", async function () {
        const result = await service.getMyBookings(otherUserId);

        assert.deepEqual(result, []);
    });

    it("should reject unauthenticated booking history requests", async function () {
        await assert.rejects(
            () => service.getMyBookings(null),
            { statusCode: 401 }
        );
    });
});