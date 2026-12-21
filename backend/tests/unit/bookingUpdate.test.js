const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
    createBookingService
} = require("../../services/bookingService");

describe("Booking Update Service", function () {

    const userId = new mongoose.Types.ObjectId().toString();
    const adminId = new mongoose.Types.ObjectId().toString();
    const bookingId = new mongoose.Types.ObjectId().toString();
    const showtimeId = new mongoose.Types.ObjectId().toString();

    const admin = {
        id: adminId,
        role: "admin"
    };

    const customer = {
        id: userId,
        role: "customer"
    };

    const validUpdate = {
        bookingStatus: "confirmed",
        paymentStatus: "paid"
    };

    let booking;
    let showtime;
    let bookingService;
    let updateCalls;

    beforeEach(function () {

        updateCalls = 0;

        booking = {
            _id: bookingId,
            userId,
            showtimeId,
            bookingStatus: "pending",
            paymentStatus: "pending",
            totalAmount: 1500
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

            updateBookingRecord: async (data) => {
                updateCalls++;
                return data;
            }
        });
    });

    it("should allow admins to confirm pending bookings", async function () {

        const result = await bookingService.updateBooking(
            admin,
            bookingId,
            validUpdate
        );

        assert.equal(result.bookingId, bookingId);
        assert.equal(result.bookingStatus, "confirmed");
        assert.equal(result.paymentStatus, "paid");
        assert.equal(result.expectedStatus, "pending");
        assert.equal(result.expectedPaymentStatus, "pending");
        assert.equal(updateCalls, 1);
    });

    it("should reject unauthenticated users", async function () {

        await assert.rejects(
            () => bookingService.updateBooking(
                null, bookingId, validUpdate
            ),
            { statusCode: 401 }
        );

        assert.equal(updateCalls, 0);
    });

    it("should reject customer update requests", async function () {

        await assert.rejects(
            () => bookingService.updateBooking(
                customer, bookingId, validUpdate
            ),
            { statusCode: 403 }
        );

        assert.equal(updateCalls, 0);
    });

    it("should reject invalid booking IDs", async function () {

        await assert.rejects(
            () => bookingService.updateBooking(
                admin, "invalid-id", validUpdate
            ),
            { statusCode: 400 }
        );
    });

    it("should reject missing bookings", async function () {

        const missingId = new mongoose.Types.ObjectId().toString();

        await assert.rejects(
            () => bookingService.updateBooking(
                admin, missingId, validUpdate
            ),
            { statusCode: 404 }
        );
    });

    it("should reject cancelled booking updates", async function () {

        booking.bookingStatus = "cancelled";

        await assert.rejects(
            () => bookingService.updateBooking(
                admin, bookingId, validUpdate
            ),
            { statusCode: 409 }
        );

        assert.equal(updateCalls, 0);
    });

    it("should reject already confirmed bookings", async function () {

        booking.bookingStatus = "confirmed";

        await assert.rejects(
            () => bookingService.updateBooking(
                admin, bookingId, validUpdate
            ),
            { statusCode: 409 }
        );
    });

    it("should reject invalid update requests", async function () {

        await assert.rejects(
            () => bookingService.updateBooking(
                admin, bookingId, null
            ),
            { statusCode: 400 }
        );
    });

    it("should reject unauthorized price changes", async function () {

        await assert.rejects(
            () => bookingService.updateBooking(
                admin,
                bookingId,
                {
                    ...validUpdate,
                    totalAmount: 1
                }
            ),
            { statusCode: 400 }
        );

        assert.equal(updateCalls, 0);
    });

    it("should reject incomplete update fields", async function () {

        await assert.rejects(
            () => bookingService.updateBooking(
                admin,
                bookingId,
                {
                    bookingStatus: "confirmed"
                }
            ),
            { statusCode: 400 }
        );
    });

    it("should reject invalid status transitions", async function () {

        await assert.rejects(
            () => bookingService.updateBooking(
                admin,
                bookingId,
                {
                    bookingStatus: "confirmed",
                    paymentStatus: "failed"
                }
            ),
            { statusCode: 400 }
        );
    });

    it("should reject invalid existing payment statuses", async function () {

        booking.paymentStatus = "refunded";

        await assert.rejects(
            () => bookingService.updateBooking(
                admin, bookingId, validUpdate
            ),
            { statusCode: 409 }
        );
    });

    it("should reject updates when showtime is missing", async function () {

        showtime = null;

        await assert.rejects(
            () => bookingService.updateBooking(
                admin, bookingId, validUpdate
            ),
            { statusCode: 404 }
        );
    });

    it("should reject updates for cancelled showtimes", async function () {

        showtime.status = "cancelled";

        await assert.rejects(
            () => bookingService.updateBooking(
                admin, bookingId, validUpdate
            ),
            { statusCode: 409 }
        );
    });

    it("should reject updates after showtime starts", async function () {

        showtime.startTime = new Date(Date.now() - 3600000);

        await assert.rejects(
            () => bookingService.updateBooking(
                admin, bookingId, validUpdate
            ),
            { statusCode: 409 }
        );

        assert.equal(updateCalls, 0);
    });
});