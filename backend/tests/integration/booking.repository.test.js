const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const Booking = require("../../models/Booking");
const Seat = require("../../models/Seat");
const SeatReservation = require("../../models/SeatReservation");

const repository = require("../../repositories/bookingRepository");

const runTests =
    process.env.RUN_BOOKING_DB_TESTS === "1";

const describeDB = runTests ? describe : describe.skip;

describeDB("Booking Repository Integration Tests", function () {

    this.timeout(30000);

    const testDatabase =
        `cinego_booking_test_${process.pid}_${Date.now()}`;

    const mongoUri =
        `mongodb://127.0.0.1:27018/${testDatabase}` +
        "?replicaSet=rs0&directConnection=true";

    const objectId = () => new mongoose.Types.ObjectId();

    let hallId;
    let showtimeId;
    let userId;
    let anotherUserId;
    let seatA;
    let seatB;
    let connected = false;

    before(async function () {

        assert.equal(mongoose.connection.readyState, 0);

        await mongoose.connect(mongoUri, {
            serverSelectionTimeoutMS: 5000
        });

        connected = true;

        await Booking.init();
        await Seat.init();
        await SeatReservation.init();
    });

    beforeEach(async function () {

        await SeatReservation.deleteMany({});
        await Booking.deleteMany({});
        await Seat.deleteMany({});

        await mongoose.connection
            .collection("halls").deleteMany({});

        await mongoose.connection
            .collection("showtimes").deleteMany({});

        hallId = objectId();
        showtimeId = objectId();
        userId = objectId();
        anotherUserId = objectId();

        await mongoose.connection.collection("halls").insertOne({
            _id: hallId,
            name: "Booking Test Hall",
            status: "active"
        });

        await mongoose.connection.collection("showtimes").insertOne({
            _id: showtimeId,
            hallId,
            status: "scheduled",
            startTime: new Date(Date.now() + 3600000),
            ticketPrice: 1500
        });

        seatA = await Seat.create({
            hallId,
            row: "A",
            seatNumber: 1,
            seatType: "standard",
            status: "active"
        });

        seatB = await Seat.create({
            hallId,
            row: "A",
            seatNumber: 2,
            seatType: "standard",
            status: "active"
        });
    });

    after(async function () {

        if (connected) {
            try {
                assert.equal(
                    mongoose.connection.name,
                    testDatabase
                );

                await mongoose.connection.dropDatabase();

            } finally {
                await mongoose.disconnect();
            }
        }
    });

    async function holdSeat(
        seat,
        owner = userId,
        expiresAt = new Date(Date.now() + 300000)
    ) {
        return SeatReservation.create({
            showtimeId,
            seatId: seat._id,
            userId: owner,
            status: "held",
            expiresAt
        });
    }

    function bookingData(seats) {
        return {
            userId: String(userId),
            showtimeId: String(showtimeId),
            seatIds: seats.map(seat => String(seat._id))
        };
    }

    async function createBooking(seats = [seatA]) {

        for (const seat of seats) {
            await holdSeat(seat);
        }

        return repository.reserveAndCreateBooking(
            bookingData(seats)
        );
    }

    function confirmBooking(booking) {
        return repository.updateBookingRecord({
            bookingId: String(booking._id),
            expectedStatus: "pending",
            expectedPaymentStatus: "pending",
            bookingStatus: "confirmed",
            paymentStatus: "paid"
        });
    }

    function cancelBooking(booking) {
        return repository.cancelBookingAndReleaseSeats({
            bookingId: String(booking._id),
            expectedStatus: booking.bookingStatus,
            bookingStatus: "cancelled",
            paymentStatus:
                booking.paymentStatus === "paid"
                    ? "refunded"
                    : booking.paymentStatus
        });
    }

    function deleteBooking(booking) {
        return repository.softDeleteBookingRecord({
            bookingId: String(booking._id),
            expectedStatus: "cancelled",
            expectedPaymentStatus: booking.paymentStatus,
            expectedDeletedAt: null,
            deletedAt: new Date()
        });
    }

    describe("Atomic Booking Creation", function () {

        it("should create a valid single-seat booking", async function () {

            const booking = await createBooking();

            assert.equal(booking.bookingStatus, "pending");
            assert.equal(booking.paymentStatus, "pending");
            assert.equal(booking.totalAmount, 1500);

            const reservation = await SeatReservation.findOne({
                seatId: seatA._id
            });

            assert.equal(
                String(reservation.bookingId),
                String(booking._id)
            );

            assert.equal(reservation.expiresAt, null);
        });

        it("should create a multiple-seat booking", async function () {

            const booking = await createBooking([seatA, seatB]);

            assert.equal(booking.seatIds.length, 2);
            assert.equal(booking.totalAmount, 3000);

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id
                }),
                2
            );
        });

        it("should calculate the price on the server", async function () {

            await holdSeat(seatA);

            const booking =
                await repository.reserveAndCreateBooking({
                    ...bookingData([seatA]),
                    totalAmount: 1
                });

            assert.equal(booking.totalAmount, 1500);
        });

        it("should reject another user's seat hold", async function () {

            await holdSeat(seatA, anotherUserId);

            await assert.rejects(
                repository.reserveAndCreateBooking(
                    bookingData([seatA])
                ),
                { statusCode: 409 }
            );

            assert.equal(await Booking.countDocuments(), 0);
        });

        it("should reject an expired seat hold", async function () {

            await holdSeat(
                seatA,
                userId,
                new Date(Date.now() - 1000)
            );

            await assert.rejects(
                repository.reserveAndCreateBooking(
                    bookingData([seatA])
                ),
                { statusCode: 409 }
            );

            assert.equal(await Booking.countDocuments(), 0);
        });

        it("should roll back incomplete reservations", async function () {

            const original = await holdSeat(seatA);

            await assert.rejects(
                repository.reserveAndCreateBooking(
                    bookingData([seatA, seatB])
                ),
                { statusCode: 409 }
            );

            assert.equal(await Booking.countDocuments(), 0);

            const reservation =
                await SeatReservation.findById(original._id);

            assert.equal(reservation.bookingId == null, true);

            assert.equal(
                reservation.expiresAt.getTime(),
                original.expiresAt.getTime()
            );
        });

        it("should prevent concurrent duplicate bookings", async function () {

            await holdSeat(seatA);

            const results = await Promise.allSettled([
                repository.reserveAndCreateBooking(
                    bookingData([seatA])
                ),
                repository.reserveAndCreateBooking(
                    bookingData([seatA])
                )
            ]);

            assert.equal(
                results.filter(r => r.status === "fulfilled").length,
                1
            );

            const rejected =
                results.filter(r => r.status === "rejected");

            assert.equal(rejected.length, 1);
            assert.equal(rejected[0].reason.statusCode, 409);

            assert.equal(await Booking.countDocuments(), 1);
        });
    });

    describe("Atomic Booking Confirmation", function () {

        it("should confirm a pending booking", async function () {

            const booking = await createBooking();

            const confirmed = await confirmBooking(booking);

            assert.equal(confirmed.bookingStatus, "confirmed");
            assert.equal(confirmed.paymentStatus, "paid");
        });

        it("should convert held seats to booked", async function () {

            const booking = await createBooking([seatA, seatB]);

            await confirmBooking(booking);

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id,
                    status: "booked"
                }),
                2
            );
        });

        it("should roll back incomplete confirmation", async function () {

            const booking = await createBooking([seatA, seatB]);

            await SeatReservation.deleteOne({
                bookingId: booking._id,
                seatId: seatB._id
            });

            await assert.rejects(
                confirmBooking(booking),
                { statusCode: 409 }
            );

            const stored = await Booking.findById(booking._id);

            assert.equal(stored.bookingStatus, "pending");
            assert.equal(stored.paymentStatus, "pending");

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id,
                    status: "booked"
                }),
                0
            );
        });

        it("should reject duplicate confirmation", async function () {

            const booking = await createBooking();

            await confirmBooking(booking);

            await assert.rejects(
                confirmBooking(booking),
                { statusCode: 409 }
            );
        });
    });

    describe("Cancellation and Soft Deletion", function () {

        it("should cancel a pending booking", async function () {

            const booking = await createBooking();

            const cancelled = await cancelBooking(booking);

            assert.equal(cancelled.bookingStatus, "cancelled");
            assert.equal(cancelled.paymentStatus, "pending");
        });

        it("should cancel a confirmed booking", async function () {

            const booking = await createBooking();

            const confirmed = await confirmBooking(booking);

            const cancelled = await cancelBooking(confirmed);

            assert.equal(cancelled.bookingStatus, "cancelled");
        });

        it("should record a simulated refund status", async function () {

            const booking = await createBooking();

            const confirmed = await confirmBooking(booking);

            const cancelled = await cancelBooking(confirmed);

            assert.equal(cancelled.paymentStatus, "refunded");
        });

        it("should release all reserved seats", async function () {

            const booking = await createBooking([seatA, seatB]);

            await cancelBooking(booking);

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id
                }),
                0
            );
        });

        it("should soft delete a cancelled booking", async function () {

            const booking = await createBooking();

            const cancelled = await cancelBooking(booking);

            const deleted = await deleteBooking(cancelled);

            assert.ok(deleted.deletedAt instanceof Date);

            const activeBookings =
                await repository.findAllBookings();

            assert.equal(activeBookings.length, 0);
        });

        it("should preserve soft-deleted booking records", async function () {

            const booking = await createBooking();

            const cancelled = await cancelBooking(booking);

            await deleteBooking(cancelled);

            const stored = await Booking.findById(booking._id);

            assert.ok(stored);
            assert.ok(stored.deletedAt);
            assert.equal(stored.totalAmount, 1500);
            assert.equal(stored.bookingStatus, "cancelled");
            assert.equal(stored.paymentStatus, "pending");
            assert.equal(
                stored.bookingReference,
                booking.bookingReference
            );
        });
    });
});