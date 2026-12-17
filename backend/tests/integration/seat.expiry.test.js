const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const Seat = require("../../models/Seat");
const SeatReservation = require("../../models/SeatReservation");

const {
    cleanupExpiredHolds
} = require("../../services/seatExpiryService");

const {
    holdSeats,
    HOLD_DURATION
} = require("../../services/seatHoldService");

const runTests =
    process.env.RUN_SEAT_EXPIRY_TESTS === "1";

const describeDB = runTests ? describe : describe.skip;

describeDB("Seat Expiry Integration Tests", function () {

    this.timeout(30000);

    const testDatabase =
        `cinego_seat_expiry_test_${process.pid}_${Date.now()}`;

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
    let seatC;
    let cutoff;

    async function createReservation(seat, options = {}) {

        return SeatReservation.create({
            showtimeId,
            seatId: seat._id,
            userId,
            status: "held",
            expiresAt: new Date(cutoff.getTime() - 60000),
            ...options
        });
    }

    async function findReservation(seat) {

        return SeatReservation.findOne({
            showtimeId,
            seatId: seat._id
        });
    }

    function requestData(seats) {

        return {
            showtimeId: String(showtimeId),
            seatIds: seats.map(
                (seat) => String(seat._id)
            )
        };
    }

    before(async function () {

        assert.equal(
            mongoose.connection.readyState,
            0,
            "Another database connection is already active"
        );

        await mongoose.connect(mongoUri, {
            serverSelectionTimeoutMS: 5000
        });

        assert.equal(
            mongoose.connection.name,
            testDatabase
        );

        await Seat.init();
        await SeatReservation.init();
    });

    beforeEach(async function () {

        assert.equal(
            mongoose.connection.name,
            testDatabase
        );

        await SeatReservation.deleteMany({});
        await Seat.deleteMany({});

        await mongoose.connection
            .collection("halls")
            .deleteMany({});

        await mongoose.connection
            .collection("showtimes")
            .deleteMany({});

        cutoff = new Date();

        hallId = objectId();
        showtimeId = objectId();
        userId = objectId();
        anotherUserId = objectId();

        await mongoose.connection.collection("halls").insertOne({
            _id: hallId,
            name: "Test Hall",
            status: "active"
        });

        await mongoose.connection.collection("showtimes").insertOne({
            _id: showtimeId,
            hallId,
            status: "scheduled",
            startTime: new Date(Date.now() + 60 * 60 * 1000),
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

        seatC = await Seat.create({
            hallId,
            row: "A",
            seatNumber: 3,
            seatType: "standard",
            status: "active"
        });
    });

    after(async function () {

        if (
            mongoose.connection.readyState === 1 &&
            mongoose.connection.name === testDatabase
        ) {

            try {
                await mongoose.connection.dropDatabase();
            } finally {
                await mongoose.disconnect();
            }
        }
    });

    it("should remove an expired temporary hold", async function () {

        await createReservation(seatA);

        const result = await cleanupExpiredHolds(cutoff);

        assert.equal(result.success, true);
        assert.equal(result.data.deletedCount, 1);

        assert.equal(
            await findReservation(seatA),
            null
        );
    });

    it("should protect an active temporary hold", async function () {

        await createReservation(seatA, {
            expiresAt: new Date(
                cutoff.getTime() + HOLD_DURATION
            )
        });

        const result = await cleanupExpiredHolds(cutoff);

        assert.equal(result.data.deletedCount, 0);

        assert.ok(
            await findReservation(seatA)
        );
    });

    it("should protect booked reservations", async function () {

        await createReservation(seatA, {
            status: "booked",
            expiresAt: new Date(
                cutoff.getTime() - 60000
            )
        });

        const result = await cleanupExpiredHolds(cutoff);

        assert.equal(result.data.deletedCount, 0);

        const reservation = await findReservation(seatA);

        assert.ok(reservation);
        assert.equal(reservation.status, "booked");
    });

    it("should protect expired booking-linked reservations", async function () {

        const bookingId = objectId();

        await createReservation(seatA, {
            bookingId
        });

        const result = await cleanupExpiredHolds(cutoff);

        assert.equal(result.data.deletedCount, 0);

        const reservation = await findReservation(seatA);

        assert.ok(reservation);

        assert.equal(
            String(reservation.bookingId),
            String(bookingId)
        );
    });

    it("should protect reservations with null expiry time", async function () {

        await createReservation(seatA, {
            expiresAt: null
        });

        const result = await cleanupExpiredHolds(cutoff);

        assert.equal(result.data.deletedCount, 0);

        assert.ok(
            await findReservation(seatA)
        );
    });

    it("should protect reservations with missing expiry time", async function () {

        await SeatReservation.collection.insertOne({
            showtimeId,
            seatId: seatA._id,
            userId,
            status: "held"
        });

        const result = await cleanupExpiredHolds(cutoff);

        assert.equal(result.data.deletedCount, 0);

        assert.ok(
            await findReservation(seatA)
        );
    });

    it("should remove holds expiring exactly at the cutoff time", async function () {

        await createReservation(seatA, {
            expiresAt: cutoff
        });

        const result = await cleanupExpiredHolds(cutoff);

        assert.equal(result.data.deletedCount, 1);

        assert.equal(
            await findReservation(seatA),
            null
        );
    });

    it("should remove multiple expired holds while protecting active holds", async function () {

        await createReservation(seatA);
        await createReservation(seatB);

        await createReservation(seatC, {
            expiresAt: new Date(
                cutoff.getTime() + HOLD_DURATION
            )
        });

        const result = await cleanupExpiredHolds(cutoff);

        assert.equal(result.data.deletedCount, 2);

        assert.equal(
            await findReservation(seatA),
            null
        );

        assert.equal(
            await findReservation(seatB),
            null
        );

        assert.ok(
            await findReservation(seatC)
        );
    });

    it("should safely process repeated cleanup requests", async function () {

        await createReservation(seatA);

        const first = await cleanupExpiredHolds(cutoff);
        const second = await cleanupExpiredHolds(cutoff);

        assert.equal(first.success, true);
        assert.equal(first.data.deletedCount, 1);

        assert.equal(second.success, true);
        assert.equal(second.data.deletedCount, 0);
    });

    it("should reject invalid cleanup reference times", async function () {

        await assert.rejects(
            () => cleanupExpiredHolds("invalid-date"),
            (error) => error.statusCode === 400
        );

        await assert.rejects(
            () => cleanupExpiredHolds(new Date("invalid")),
            (error) => error.statusCode === 400
        );

        await assert.rejects(
            () => cleanupExpiredHolds(null),
            (error) => error.statusCode === 400
        );
    });

    it("should safely handle concurrent cleanup requests", async function () {

        await createReservation(seatA);
        await createReservation(seatB);
        await createReservation(seatC);

        const results = await Promise.all([
            cleanupExpiredHolds(cutoff),
            cleanupExpiredHolds(cutoff),
            cleanupExpiredHolds(cutoff)
        ]);

        const totalDeleted = results.reduce(
            (total, result) =>
                total + result.data.deletedCount,
            0
        );

        assert.equal(totalDeleted, 3);

        assert.equal(
            await SeatReservation.countDocuments({}),
            0
        );
    });

    it("should protect a renewed hold during concurrent cleanup", async function () {

        await createReservation(seatA);

        const results = await Promise.all([
            cleanupExpiredHolds(cutoff),

            holdSeats(
                String(anotherUserId),
                requestData([seatA])
            )
        ]);

        assert.equal(results[0].success, true);
        assert.equal(results[1].success, true);

        const reservation = await findReservation(seatA);

        assert.ok(reservation);
        assert.equal(reservation.status, "held");

        assert.equal(
            String(reservation.userId),
            String(anotherUserId)
        );

        assert.ok(
            reservation.expiresAt.getTime() > Date.now()
        );

        assert.equal(
            await SeatReservation.countDocuments({
                showtimeId,
                seatId: seatA._id
            }),
            1
        );
    });

    it("should allow another user to hold a seat after cleanup", async function () {

        await createReservation(seatA);

        const cleanup = await cleanupExpiredHolds(cutoff);

        assert.equal(cleanup.data.deletedCount, 1);

        const result = await holdSeats(
            String(anotherUserId),
            requestData([seatA])
        );

        assert.equal(result.success, true);

        const reservation = await findReservation(seatA);

        assert.ok(reservation);
        assert.equal(reservation.status, "held");

        assert.equal(
            String(reservation.userId),
            String(anotherUserId)
        );

        assert.ok(
            reservation.expiresAt.getTime() > Date.now()
        );
    });
});