const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Booking = require("../../models/Booking");

const {
    createBookingService
} = require("../../services/bookingService");

describe("Booking Soft Deletion Service", function () {

    const adminId = new mongoose.Types.ObjectId().toString();
    const customerId = new mongoose.Types.ObjectId().toString();
    const bookingId = new mongoose.Types.ObjectId().toString();

    const admin = {
        id: adminId,
        role: "admin"
    };

    let booking;
    let bookingService;
    let deleteCalls;

    beforeEach(function () {

        deleteCalls = 0;

        booking = {
            _id: bookingId,
            userId: customerId,
            bookingStatus: "cancelled",
            paymentStatus: "refunded",
            deletedAt: null
        };

        bookingService = createBookingService({

            findBookingById: async (id) => {
                return id === bookingId ? booking : null;
            },

            softDeleteBookingRecord: async (data) => {
                deleteCalls++;

                return {
                    ...booking,
                    deletedAt: data.deletedAt
                };
            }
        });
    });

    it("should default deletedAt to null", function () {

        const record = new Booking();

        assert.equal(record.deletedAt, null);
    });

    it("should allow admins to soft delete cancelled bookings", async function () {

        const result = await bookingService.deleteBooking(
            admin,
            bookingId
        );

        assert.ok(result.deletedAt instanceof Date);
        assert.equal(deleteCalls, 1);
    });

    it("should preserve booking and payment records", async function () {

        const result = await bookingService.deleteBooking(
            admin,
            bookingId
        );

        assert.equal(result._id, bookingId);
        assert.equal(result.userId, customerId);
        assert.equal(result.bookingStatus, "cancelled");
        assert.equal(result.paymentStatus, "refunded");
    });

    it("should reject unauthenticated users", async function () {

        await assert.rejects(
            () => bookingService.deleteBooking(null, bookingId),
            { statusCode: 401 }
        );

        assert.equal(deleteCalls, 0);
    });

    it("should reject customer deletion requests", async function () {

        await assert.rejects(
            () => bookingService.deleteBooking({
                id: customerId,
                role: "customer"
            }, bookingId),
            { statusCode: 403 }
        );

        assert.equal(deleteCalls, 0);
    });

    it("should reject invalid booking IDs", async function () {

        await assert.rejects(
            () => bookingService.deleteBooking(admin, "invalid-id"),
            { statusCode: 400 }
        );
    });

    it("should reject missing bookings", async function () {

        const missingId = new mongoose.Types.ObjectId().toString();

        await assert.rejects(
            () => bookingService.deleteBooking(admin, missingId),
            { statusCode: 404 }
        );
    });

    it("should reject pending bookings", async function () {

        booking.bookingStatus = "pending";

        await assert.rejects(
            () => bookingService.deleteBooking(admin, bookingId),
            { statusCode: 409 }
        );

        assert.equal(deleteCalls, 0);
    });

    it("should reject confirmed bookings", async function () {

        booking.bookingStatus = "confirmed";

        await assert.rejects(
            () => bookingService.deleteBooking(admin, bookingId),
            { statusCode: 409 }
        );

        assert.equal(deleteCalls, 0);
    });

    it("should reject already deleted bookings", async function () {

        booking.deletedAt = new Date();

        await assert.rejects(
            () => bookingService.deleteBooking(admin, bookingId),
            { statusCode: 409 }
        );

        assert.equal(deleteCalls, 0);
    });

    it("should reject bookings with unresolved paid status", async function () {

        booking.paymentStatus = "paid";

        await assert.rejects(
            () => bookingService.deleteBooking(admin, bookingId),
            { statusCode: 409 }
        );

        assert.equal(deleteCalls, 0);
    });

    it("should allow cancelled bookings with pending payments", async function () {

        booking.paymentStatus = "pending";

        const result = await bookingService.deleteBooking(
            admin,
            bookingId
        );

        assert.ok(result.deletedAt instanceof Date);
    });

    it("should allow cancelled bookings with failed payments", async function () {

        booking.paymentStatus = "failed";

        const result = await bookingService.deleteBooking(
            admin,
            bookingId
        );

        assert.ok(result.deletedAt instanceof Date);
    });
});