const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const Booking = require("../../models/Booking");
const Seat = require("../../models/Seat");
const SeatReservation = require("../../models/SeatReservation");
require("../../models/User");
require("../../models/Showtime");
require("../../models/Movie");
require("../../models/Hall");
require("../../models/Cinema");

const repository = require("../../repositories/bookingRepository");
const {
    expirePendingBookings
} = require("../../services/bookingExpiryService");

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

        it("should protect checked-in bookings from repository cancellation", async function () {

            const booking = await createBooking([seatA, seatB]);

            const confirmed = await confirmBooking(booking);

            const adminUserId = new mongoose.Types.ObjectId();

            await repository.checkInBookingRecord({
                bookingId: confirmed._id,
                adminUserId,
                checkedInAt: new Date()
            });

            await assert.rejects(
                () => repository.cancelBookingAndReleaseSeats({
                    bookingId: confirmed._id,
                    expectedStatus: "confirmed"
                }),
                error => error.statusCode === 409
            );

            const stored = await Booking.findById(confirmed._id);

            assert.equal(stored.bookingStatus, "confirmed");
            assert.equal(stored.paymentStatus, "paid");
            assert.equal(stored.checkInStatus, "checked_in");
            assert.equal(stored.deletedAt, null);

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: confirmed._id,
                    status: "booked"
                }),
                2
            );
        });

        it("should prevent concurrent check-in and cancellation from both succeeding", async function () {

            const booking = await createBooking([seatA, seatB]);

            const confirmed = await confirmBooking(booking);

            const adminUserId = new mongoose.Types.ObjectId();

            const results = await Promise.allSettled([
                repository.checkInBookingRecord({
                    bookingId: confirmed._id,
                    adminUserId,
                    checkedInAt: new Date()
                }),

                repository.cancelBookingAndReleaseSeats({
                    bookingId: confirmed._id,
                    expectedStatus: "confirmed"
                })
            ]);

            const successful = results.filter(
                result => result.status === "fulfilled"
            );

            const rejected = results.filter(
                result => result.status === "rejected"
            );

            assert.equal(successful.length, 1);
            assert.equal(rejected.length, 1);
            assert.equal(rejected[0].reason.statusCode, 409);

            const stored = await Booking.findById(confirmed._id);

            const reservations = await SeatReservation.countDocuments({
                bookingId: confirmed._id
            });

            if (results[0].status === "fulfilled") {

                assert.equal(stored.checkInStatus, "checked_in");
                assert.equal(stored.bookingStatus, "confirmed");
                assert.equal(stored.paymentStatus, "paid");
                assert.equal(reservations, 2);

            } else {

                assert.equal(stored.checkInStatus, "not_checked_in");
                assert.equal(stored.bookingStatus, "cancelled");
                assert.equal(stored.paymentStatus, "refunded");
                assert.equal(reservations, 0);
            }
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

    describe("Pending Booking Expiry", function () {

        async function makeExpiredBooking() {

            const booking = await createBooking([seatA]);

            await Booking.updateOne(
                { _id: booking._id },
                {
                    $set: {
                        expiresAt: new Date(Date.now() - 1000)
                    }
                }
            );

            return booking;
        }

        it("should assign a ten-minute booking expiry", async function () {

            const before = Date.now();
            const booking = await createBooking([seatA]);
            const after = Date.now();

            assert.ok(booking.expiresAt instanceof Date);

            const expiry = booking.expiresAt.getTime();

            assert.ok(expiry >= before + 600000);
            assert.ok(expiry <= after + 600000);
        });

        it("should limit booking expiry to showtime start", async function () {

            const startTime = new Date(Date.now() + 120000);

            await mongoose.connection
                .collection("showtimes")
                .updateOne(
                    { _id: showtimeId },
                    { $set: { startTime } }
                );

            const booking = await createBooking([seatA]);

            assert.equal(
                booking.expiresAt.getTime(),
                startTime.getTime()
            );
        });

        it("should cancel an expired pending booking", async function () {

            const booking = await makeExpiredBooking();

            const result = await expirePendingBookings();

            const updated = await Booking.findById(booking._id);

            assert.equal(result.expiredCount, 1);
            assert.equal(updated.bookingStatus, "cancelled");
            assert.equal(updated.paymentStatus, "pending");
            assert.equal(updated.expiresAt, null);
        });

        it("should release seats belonging to an expired booking", async function () {

            const booking = await makeExpiredBooking();

            await expirePendingBookings();

            const remaining = await SeatReservation.countDocuments({
                bookingId: booking._id
            });

            assert.equal(remaining, 0);
        });

        it("should protect active pending bookings", async function () {

            const booking = await createBooking([seatA]);

            const result = await expirePendingBookings();

            const updated = await Booking.findById(booking._id);

            assert.equal(result.expiredCount, 0);
            assert.equal(updated.bookingStatus, "pending");

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id
                }),
                1
            );
        });

        it("should protect confirmed bookings", async function () {

            const booking = await createBooking([seatA]);

            await confirmBooking(booking);

            await Booking.updateOne(
                { _id: booking._id },
                {
                    $set: {
                        expiresAt: new Date(Date.now() - 1000)
                    }
                }
            );

            const result = await expirePendingBookings();

            const updated = await Booking.findById(booking._id);

            assert.equal(result.expiredCount, 0);
            assert.equal(updated.bookingStatus, "confirmed");
            assert.equal(updated.paymentStatus, "paid");

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id,
                    status: "booked"
                }),
                1
            );
        });

        it("should reject confirmation of an expired booking", async function () {

            const booking = await makeExpiredBooking();

            await assert.rejects(
                () => confirmBooking(booking),
                error => error.statusCode === 409
            );

            const updated = await Booking.findById(booking._id);

            assert.equal(updated.bookingStatus, "pending");
            assert.equal(updated.paymentStatus, "pending");
        });

        it("should safely handle repeated expiry cleanup", async function () {

            await makeExpiredBooking();

            const first = await expirePendingBookings();
            const second = await expirePendingBookings();

            assert.equal(first.expiredCount, 1);
            assert.equal(second.expiredCount, 0);
        });

        it("should safely handle concurrent expiry cleanup", async function () {

            const booking = await makeExpiredBooking();

            const results = await Promise.all([
                expirePendingBookings(),
                expirePendingBookings()
            ]);

            const total = results.reduce(
                (sum, result) => sum + result.expiredCount,
                0
            );

            assert.equal(total, 1);

            const updated = await Booking.findById(booking._id);

            assert.equal(updated.bookingStatus, "cancelled");

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id
                }),
                0
            );
        });

        it("should return affected showtime IDs", async function () {

            await makeExpiredBooking();

            const result = await expirePendingBookings();

            assert.deepEqual(
                result.affectedShowtimes,
                [String(showtimeId)]
            );
        });

        it("should preserve expired booking history", async function () {

            const booking = await makeExpiredBooking();

            await expirePendingBookings();

            const updated = await Booking.findById(booking._id);

            assert.ok(updated);

            assert.equal(
                updated.bookingReference,
                booking.bookingReference
            );

            assert.equal(
                updated.totalAmount,
                booking.totalAmount
            );

            assert.equal(updated.deletedAt, null);
        });

        it("should roll back expiry when seat release fails", async function () {

            const booking = await makeExpiredBooking();

            const originalDeleteMany = SeatReservation.deleteMany;

            try {

                SeatReservation.deleteMany = async function () {
                    throw new Error("Simulated seat release failure");
                };

                await assert.rejects(
                    () => expirePendingBookings(),
                    /Simulated seat release failure/
                );

            } finally {
                SeatReservation.deleteMany = originalDeleteMany;
            }

            const updated = await Booking.findById(booking._id);

            assert.equal(updated.bookingStatus, "pending");
            assert.equal(updated.paymentStatus, "pending");
            assert.ok(updated.expiresAt instanceof Date);

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id,
                    status: "held"
                }),
                1
            );
        });

        it("should not automatically cancel legacy bookings without expiry", async function () {

            const booking = await createBooking([seatA]);

            await Booking.updateOne(
                { _id: booking._id },
                { $unset: { expiresAt: 1 } }
            );

            const result = await expirePendingBookings();

            const updated = await Booking.findById(booking._id);

            assert.equal(result.expiredCount, 0);
            assert.equal(updated.bookingStatus, "pending");

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id
                }),
                1
            );
        });

        it("should protect paid bookings from expiry cleanup", async function () {

            const booking = await makeExpiredBooking();

            await Booking.updateOne(
                { _id: booking._id },
                { $set: { paymentStatus: "paid" } }
            );

            const result = await expirePendingBookings();

            const updated = await Booking.findById(booking._id);

            assert.equal(result.expiredCount, 0);
            assert.equal(updated.bookingStatus, "pending");
            assert.equal(updated.paymentStatus, "paid");

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id
                }),
                1
            );
        });

        it("should notify only after expiry transaction commits", async function () {

            const booking = await makeExpiredBooking();

            const notifications = [];

            const result = await expirePendingBookings(
                new Date(),
                {
                    onExpired: async id => {

                        const updated = await Booking.findById(
                            booking._id
                        );

                        const remaining =
                            await SeatReservation.countDocuments({
                                bookingId: booking._id
                            });

                        notifications.push({
                            showtimeId: id,
                            bookingStatus: updated.bookingStatus,
                            expiresAt: updated.expiresAt,
                            remaining
                        });
                    }
                }
            );

            assert.equal(result.expiredCount, 1);

            assert.deepEqual(notifications, [
                {
                    showtimeId: String(showtimeId),
                    bookingStatus: "cancelled",
                    expiresAt: null,
                    remaining: 0
                }
            ]);
        });

        it("should not notify when expiry transaction rolls back", async function () {

            const booking = await makeExpiredBooking();

            const notifications = [];

            const originalDeleteMany =
                SeatReservation.deleteMany;

            try {

                SeatReservation.deleteMany = async function () {

                    throw new Error(
                        "Simulated expiry transaction failure"
                    );
                };

                await assert.rejects(
                    () => expirePendingBookings(
                        new Date(),
                        {
                            onExpired: id => {
                                notifications.push(id);
                            }
                        }
                    ),
                    /Simulated expiry transaction failure/
                );

            } finally {

                SeatReservation.deleteMany =
                    originalDeleteMany;
            }

            assert.equal(notifications.length, 0);

            const updated = await Booking.findById(
                booking._id
            );

            assert.equal(updated.bookingStatus, "pending");

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id,
                    status: "held"
                }),
                1
            );
        });

        it("should notify only once during concurrent expiry cleanup", async function () {

            await makeExpiredBooking();

            const notifications = [];

            const options = {
                onExpired: id => {
                    notifications.push(id);
                }
            };

            const now = new Date();

            const results = await Promise.all([
                expirePendingBookings(now, options),
                expirePendingBookings(now, options)
            ]);

            const total = results.reduce(
                (sum, result) => sum + result.expiredCount,
                0
            );

            assert.equal(total, 1);

            assert.deepEqual(
                notifications,
                [String(showtimeId)]
            );
        });

        it("should preserve committed expiry when notification fails", async function () {

            const booking = await makeExpiredBooking();

            let callbackCalls = 0;

            const result = await expirePendingBookings(
                new Date(),
                {
                    onExpired: async () => {

                        callbackCalls++;

                        throw new Error(
                            "Simulated notification failure"
                        );
                    }
                }
            );

            assert.equal(callbackCalls, 1);
            assert.equal(result.expiredCount, 1);

            const updated = await Booking.findById(
                booking._id
            );

            assert.equal(updated.bookingStatus, "cancelled");
            assert.equal(updated.expiresAt, null);

            assert.equal(
                await SeatReservation.countDocuments({
                    bookingId: booking._id
                }),
                0
            );
        });

        it("should reject invalid expiry reference times", async function () {

            await assert.rejects(
                () => expirePendingBookings(new Date("invalid")),
                TypeError
            );
        });
    });
});