const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
    createBookingService,
    BookingError
} = require("../../services/bookingService");

describe("Booking Payment Service", function () {

    const userId = new mongoose.Types.ObjectId().toString();
    const otherUserId = new mongoose.Types.ObjectId().toString();
    const bookingId = new mongoose.Types.ObjectId().toString();
    const showtimeId = new mongoose.Types.ObjectId().toString();

    const user = {
        id: userId,
        role: "customer"
    };

    let service;
    let booking;
    let showtime;
    let enabled;
    let updateCalls;
    let updateError;

    beforeEach(function () {

        enabled = true;
        updateCalls = [];
        updateError = null;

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

        service = createBookingService({

            isSimulatedPaymentEnabled: () => enabled,

            findBookingById: async () => booking,

            findShowtime: async () => showtime,

            updateBookingRecord: async (data) => {

                updateCalls.push(data);

                if (updateError) {
                    throw updateError;
                }

                return {
                    ...booking,
                    bookingStatus: data.bookingStatus,
                    paymentStatus: data.paymentStatus
                };
            }
        });
    });

    async function expectRejection(
        statusCode,
        currentUser = user,
        currentBookingId = bookingId
    ) {
        await assert.rejects(
            service.processBookingPayment(
                currentUser,
                currentBookingId
            ),
            {
                name: "BookingError",
                statusCode
            }
        );

        assert.equal(updateCalls.length, 0);
    }

    it("should confirm an eligible pending booking", async function () {

        const result = await service.processBookingPayment(
            user,
            bookingId
        );

        assert.equal(result.bookingStatus, "confirmed");
        assert.equal(result.paymentStatus, "paid");
        assert.equal(result.totalAmount, 3000);
        assert.equal(updateCalls.length, 1);
    });

    it("should pass ownership and status guards to the repository", async function () {

        await service.processBookingPayment(user, bookingId);

        assert.deepEqual(updateCalls[0], {
            bookingId,
            expectedUserId: userId,
            expectedStatus: "pending",
            expectedPaymentStatus: "pending",
            bookingStatus: "confirmed",
            paymentStatus: "paid"
        });
    });

    it("should support authenticated users with _id", async function () {

        const result = await service.processBookingPayment(
            { _id: userId, role: "customer" },
            bookingId
        );

        assert.equal(result.paymentStatus, "paid");
    });

    it("should reject unauthenticated users", async function () {
        await expectRejection(401, null);
    });

    it("should reject invalid authenticated user IDs", async function () {
        await expectRejection(401, {
            id: "invalid",
            role: "customer"
        });
    });

    it("should reject payments when simulation is disabled", async function () {
        enabled = false;
        await expectRejection(403);
    });

    it("should reject invalid booking IDs", async function () {
        await expectRejection(400, user, "invalid");
    });

    it("should reject missing bookings", async function () {
        booking = null;
        await expectRejection(404);
    });

    it("should reject another customer's booking", async function () {
        booking.userId = otherUserId;
        await expectRejection(403);
    });

    it("should prevent admins from paying another user's booking", async function () {
        await expectRejection(403, {
            id: otherUserId,
            role: "admin"
        });
    });

    it("should reject deleted bookings", async function () {
        booking.deletedAt = new Date();
        await expectRejection(404);
    });

    it("should reject cancelled bookings", async function () {
        booking.bookingStatus = "cancelled";
        await expectRejection(409);
    });

    it("should reject confirmed bookings", async function () {
        booking.bookingStatus = "confirmed";
        await expectRejection(409);
    });

    it("should reject already paid bookings", async function () {
        booking.paymentStatus = "paid";
        await expectRejection(409);
    });

    it("should reject failed payment states", async function () {
        booking.paymentStatus = "failed";
        await expectRejection(409);
    });

    it("should reject refunded payment states", async function () {
        booking.paymentStatus = "refunded";
        await expectRejection(409);
    });

    it("should reject expired bookings", async function () {
        booking.expiresAt = new Date(Date.now() - 1000);
        await expectRejection(409);
    });

    it("should reject bookings without an expiry", async function () {
        booking.expiresAt = null;
        await expectRejection(409);
    });

    it("should reject invalid expiry dates", async function () {
        booking.expiresAt = "invalid-date";
        await expectRejection(409);
    });

    it("should reject negative booking amounts", async function () {
        booking.totalAmount = -100;
        await expectRejection(500);
    });

    it("should reject non-numeric booking amounts", async function () {
        booking.totalAmount = "3000";
        await expectRejection(500);
    });

    it("should reject infinite booking amounts", async function () {
        booking.totalAmount = Infinity;
        await expectRejection(500);
    });

    it("should reject missing showtimes", async function () {
        showtime = null;
        await expectRejection(404);
    });

    it("should reject cancelled showtimes", async function () {
        showtime.status = "cancelled";
        await expectRejection(409);
    });

    it("should reject completed showtimes", async function () {
        showtime.status = "completed";
        await expectRejection(409);
    });

    it("should reject past showtimes", async function () {
        showtime.startTime = new Date(Date.now() - 1000);
        await expectRejection(409);
    });

    it("should reject invalid showtime dates", async function () {
        showtime.startTime = "invalid-date";
        await expectRejection(409);
    });

    it("should propagate repository transaction conflicts", async function () {

        updateError = new BookingError(
            "Booking state has changed",
            409
        );

        await assert.rejects(
            service.processBookingPayment(user, bookingId),
            {
                name: "BookingError",
                statusCode: 409
            }
        );

        assert.equal(updateCalls.length, 1);
    });

    it("should propagate unexpected repository failures", async function () {

        updateError = new Error("Database unavailable");

        await assert.rejects(
            service.processBookingPayment(user, bookingId),
            /Database unavailable/
        );

        assert.equal(updateCalls.length, 1);
    });
});