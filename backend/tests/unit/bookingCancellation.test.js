const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
    createBookingService
} = require("../../services/bookingService");

describe("Booking Cancellation Service", function () {

    const userId = new mongoose.Types.ObjectId().toString();
    const otherUserId = new mongoose.Types.ObjectId().toString();
    const bookingId = new mongoose.Types.ObjectId().toString();
    const showtimeId = new mongoose.Types.ObjectId().toString();

    let booking;
    let showtime;
    let bookingService;
    let cancellationCalls;

    const customer = {
        id: userId,
        role: "customer"
    };

    beforeEach(function () {

        cancellationCalls = 0;

        booking = {
            _id: bookingId,
            userId,
            showtimeId,
            bookingStatus: "confirmed",
            paymentStatus: "paid"
        };

        showtime = {
            _id: showtimeId,
            status: "scheduled",
            startTime: new Date(Date.now() + 3600000)
        };

        bookingService = createBookingService({

            findBookingById: async (id) => {
                return id === bookingId ? booking : null;
            },

            findShowtime: async () => showtime,

            cancelBookingAndReleaseSeats: async (data) => {
                cancellationCalls++;
                return data;
            }
        });
    });

    it("should allow the owner to cancel a booking", async function () {

        const result = await bookingService.cancelBooking(
            customer,
            bookingId
        );

        assert.equal(result.bookingId, bookingId);
        assert.equal(result.bookingStatus, "cancelled");
        assert.equal(result.expectedStatus, "confirmed");
        assert.equal(cancellationCalls, 1);
    });

    it("should mark paid bookings as refunded", async function () {

        const result = await bookingService.cancelBooking(
            customer,
            bookingId
        );

        assert.equal(result.paymentStatus, "refunded");
    });

    it("should cancel pending bookings", async function () {

        booking.bookingStatus = "pending";
        booking.paymentStatus = "pending";

        const result = await bookingService.cancelBooking(
            customer,
            bookingId
        );

        assert.equal(result.bookingStatus, "cancelled");
        assert.equal(result.paymentStatus, "pending");
    });

    it("should allow admins to cancel bookings", async function () {

        const result = await bookingService.cancelBooking(
            {
                id: otherUserId,
                role: "admin"
            },
            bookingId
        );

        assert.equal(result.bookingStatus, "cancelled");
    });

    it("should reject unauthenticated users", async function () {

        await assert.rejects(
            () => bookingService.cancelBooking(null, bookingId),
            { statusCode: 401 }
        );

        assert.equal(cancellationCalls, 0);
    });

    it("should reject cancellation by another customer", async function () {

        await assert.rejects(
            () => bookingService.cancelBooking(
                {
                    id: otherUserId,
                    role: "customer"
                },
                bookingId
            ),
            { statusCode: 403 }
        );

        assert.equal(cancellationCalls, 0);
    });

    it("should reject invalid booking IDs", async function () {

        await assert.rejects(
            () => bookingService.cancelBooking(
                customer,
                "invalid-id"
            ),
            { statusCode: 400 }
        );
    });

    it("should reject missing bookings", async function () {

        const missingId = new mongoose.Types.ObjectId().toString();

        await assert.rejects(
            () => bookingService.cancelBooking(
                customer,
                missingId
            ),
            { statusCode: 404 }
        );
    });

    it("should reject already cancelled bookings", async function () {

        booking.bookingStatus = "cancelled";

        await assert.rejects(
            () => bookingService.cancelBooking(customer, bookingId),
            { statusCode: 409 }
        );

        assert.equal(cancellationCalls, 0);
    });

    it("should reject unsupported booking statuses", async function () {

        booking.bookingStatus = "invalid";

        await assert.rejects(
            () => bookingService.cancelBooking(customer, bookingId),
            { statusCode: 409 }
        );
    });

    it("should reject cancellation when showtime is missing", async function () {

        showtime = null;

        await assert.rejects(
            () => bookingService.cancelBooking(customer, bookingId),
            { statusCode: 404 }
        );
    });

    it("should reject cancellation after showtime starts", async function () {

        showtime.startTime = new Date(Date.now() - 3600000);

        await assert.rejects(
            () => bookingService.cancelBooking(customer, bookingId),
            { statusCode: 409 }
        );

        assert.equal(cancellationCalls, 0);
    });
});