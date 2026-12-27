const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
    createBookingService
} = require("../../services/bookingService");

describe("Admin Booking List Service", function () {

    const adminId = new mongoose.Types.ObjectId().toString();
    const customerId = new mongoose.Types.ObjectId().toString();

    let bookingService;
    let bookings;
    let queryCalls;

    beforeEach(function () {

        queryCalls = 0;

        bookings = [
            {
                _id: new mongoose.Types.ObjectId().toString(),
                userId: customerId,
                totalAmount: 1500,
                bookingStatus: "confirmed",
                paymentStatus: "paid"
            },
            {
                _id: new mongoose.Types.ObjectId().toString(),
                userId: new mongoose.Types.ObjectId().toString(),
                totalAmount: 3000,
                bookingStatus: "pending",
                paymentStatus: "pending"
            }
        ];

        bookingService = createBookingService({

            findAllBookings: async () => {
                queryCalls++;
                return bookings;
            }
        });
    });

    it("should allow admins to retrieve all bookings", async function () {

        const result = await bookingService.getAllBookings({
            id: adminId,
            role: "admin"
        });

        assert.equal(result.length, 2);
        assert.deepEqual(result, bookings);
        assert.equal(queryCalls, 1);
    });

    it("should return an empty list when no bookings exist", async function () {

        bookings = [];

        const result = await bookingService.getAllBookings({
            id: adminId,
            role: "admin"
        });

        assert.deepEqual(result, []);
    });

    it("should reject unauthenticated users", async function () {

        await assert.rejects(
            () => bookingService.getAllBookings(null),
            { statusCode: 401 }
        );

        assert.equal(queryCalls, 0);
    });

    it("should reject customer access", async function () {

        await assert.rejects(
            () => bookingService.getAllBookings({
                id: customerId,
                role: "customer"
            }),
            { statusCode: 403 }
        );

        assert.equal(queryCalls, 0);
    });

    it("should reject invalid user IDs", async function () {

        await assert.rejects(
            () => bookingService.getAllBookings({
                id: "invalid-id",
                role: "admin"
            }),
            { statusCode: 401 }
        );
    });

    it("should support authenticated admins with _id", async function () {

        const result = await bookingService.getAllBookings({
            _id: adminId,
            role: "admin"
        });

        assert.equal(result.length, 2);
    });

    it("should reject users without an admin role", async function () {

        await assert.rejects(
            () => bookingService.getAllBookings({
                id: customerId
            }),
            { statusCode: 403 }
        );

        assert.equal(queryCalls, 0);
    });
});