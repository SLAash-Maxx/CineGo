const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const Seat = require("../../models/Seat");
const SeatReservation = require("../../models/SeatReservation");

const {
    releaseSeats
} = require("../../services/seatReleaseService");

const {
    holdSeats,
    HOLD_DURATION
} = require("../../services/seatHoldService");

const runTests =
    process.env.RUN_SEAT_RELEASE_TESTS === "1";

const describeDB = runTests ? describe : describe.skip;

describeDB("Seat Release Integration Tests", function () {

    this.timeout(30000);

    const testDatabase =
        `cinego_seat_release_test_${process.pid}_${Date.now()}`;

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

    async function createShowtime() {

        const id = objectId();

        await mongoose.connection.collection("showtimes").insertOne({
            _id: id,
            hallId,
            status: "scheduled",
            startTime: new Date(Date.now() + 60 * 60 * 1000),
            ticketPrice: 1500
        });

        return id;
    }

    function requestData(seats, targetShowtimeId = showtimeId) {

        return {
            showtimeId: String(targetShowtimeId),
            seatIds: seats.map((seat) => String(seat._id))
        };
    }

    async function createReservation(
        seat,
        options = {}
    ) {

        return SeatReservation.create({
            showtimeId,
            seatId: seat._id,
            userId,
            status: "held",
            expiresAt: new Date(Date.now() + HOLD_DURATION),
            ...options
        });
    }

    async function findReservation(
        seat,
        targetShowtimeId = showtimeId
    ) {

        return SeatReservation.findOne({
            showtimeId: targetShowtimeId,
            seatId: seat._id
        });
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

        hallId = objectId();
        userId = objectId();
        anotherUserId = objectId();

        await mongoose.connection.collection("halls").insertOne({
            _id: hallId,
            name: "Test Hall",
            status: "active"
        });

        showtimeId = await createShowtime();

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

    it("should release the current user's held seat", async function () {

        await createReservation(seatA);

        const result = await releaseSeats(
            String(userId),
            requestData([seatA])
        );

        assert.equal(result.success, true);
        assert.equal(result.data.requestedSeats, 1);
        assert.equal(result.data.releasedSeats, 1);
        assert.equal(result.data.notReleasedSeats, 0);

        assert.equal(
            await findReservation(seatA),
            null
        );
    });

    it("should release multiple held seats", async function () {

        await createReservation(seatA);
        await createReservation(seatB);

        const result = await releaseSeats(
            String(userId),
            requestData([seatA, seatB])
        );

        assert.equal(result.success, true);
        assert.equal(result.data.requestedSeats, 2);
        assert.equal(result.data.releasedSeats, 2);
        assert.equal(result.data.notReleasedSeats, 0);

        assert.equal(
            await SeatReservation.countDocuments({
                showtimeId,
                userId
            }),
            0
        );
    });

    it("should protect another user's held seat", async function () {

        await createReservation(seatA, {
            userId: anotherUserId
        });

        const result = await releaseSeats(
            String(userId),
            requestData([seatA])
        );

        assert.equal(result.data.releasedSeats, 0);
        assert.equal(result.data.notReleasedSeats, 1);

        const reservation = await findReservation(seatA);

        assert.ok(reservation);

        assert.equal(
            String(reservation.userId),
            String(anotherUserId)
        );
    });

    it("should protect multiple seats held by another user", async function () {

        await holdSeats(
            String(anotherUserId),
            requestData([seatA, seatB])
        );

        const before = await SeatReservation.find({
            showtimeId
        }).lean();

        assert.equal(before.length, 2);

        const result = await releaseSeats(
            String(userId),
            requestData([seatA, seatB])
        );

        assert.equal(result.success, true);
        assert.equal(result.data.requestedSeats, 2);
        assert.equal(result.data.releasedSeats, 0);
        assert.equal(result.data.notReleasedSeats, 2);

        const after = await SeatReservation.find({
            showtimeId
        }).lean();

        assert.equal(after.length, 2);

        for (const original of before) {

            const current = after.find(
                (item) =>
                    String(item._id) === String(original._id)
            );

            assert.ok(current);

            assert.equal(
                String(current.userId),
                String(anotherUserId)
            );

            assert.equal(
                String(current.seatId),
                String(original.seatId)
            );

            assert.equal(current.status, "held");

            assert.equal(
                current.expiresAt.getTime(),
                original.expiresAt.getTime()
            );
        }

        const ownerRelease = await releaseSeats(
            String(anotherUserId),
            requestData([seatA, seatB])
        );

        assert.equal(ownerRelease.data.releasedSeats, 2);

        assert.equal(
            await SeatReservation.countDocuments({
                showtimeId
            }),
            0
        );
    });

    it("should protect booked seats", async function () {

        await createReservation(seatA, {
            status: "booked",
            expiresAt: null
        });

        const result = await releaseSeats(
            String(userId),
            requestData([seatA])
        );

        assert.equal(result.data.releasedSeats, 0);

        const reservation = await findReservation(seatA);

        assert.ok(reservation);
        assert.equal(reservation.status, "booked");
    });

    it("should protect reservations linked to a booking", async function () {

        const bookingId = objectId();

        await createReservation(seatA, {
            bookingId
        });

        const result = await releaseSeats(
            String(userId),
            requestData([seatA])
        );

        assert.equal(result.data.releasedSeats, 0);

        const reservation = await findReservation(seatA);

        assert.ok(reservation);

        assert.equal(
            String(reservation.bookingId),
            String(bookingId)
        );
    });

    it("should allow the owner to release an expired hold", async function () {

        await createReservation(seatA, {
            expiresAt: new Date(Date.now() - 60000)
        });

        const result = await releaseSeats(
            String(userId),
            requestData([seatA])
        );

        assert.equal(result.data.releasedSeats, 1);

        assert.equal(
            await findReservation(seatA),
            null
        );
    });

    it("should safely process repeated release requests", async function () {

        await createReservation(seatA);

        const first = await releaseSeats(
            String(userId),
            requestData([seatA])
        );

        const second = await releaseSeats(
            String(userId),
            requestData([seatA])
        );

        assert.equal(first.success, true);
        assert.equal(first.data.releasedSeats, 1);

        assert.equal(second.success, true);
        assert.equal(second.data.releasedSeats, 0);
        assert.equal(second.data.notReleasedSeats, 1);
    });

    it("should release only eligible seats in a mixed selection", async function () {

        await createReservation(seatA);

        await createReservation(seatB, {
            userId: anotherUserId
        });

        await createReservation(seatC, {
            status: "booked",
            expiresAt: null
        });

        const result = await releaseSeats(
            String(userId),
            requestData([seatA, seatB, seatC])
        );

        assert.equal(result.data.requestedSeats, 3);
        assert.equal(result.data.releasedSeats, 1);
        assert.equal(result.data.notReleasedSeats, 2);

        assert.equal(
            await findReservation(seatA),
            null
        );

        const reservationB = await findReservation(seatB);
        const reservationC = await findReservation(seatC);

        assert.ok(reservationB);
        assert.ok(reservationC);

        assert.equal(
            String(reservationB.userId),
            String(anotherUserId)
        );

        assert.equal(reservationC.status, "booked");
    });

    it("should protect reservations from other showtimes", async function () {

        const anotherShowtimeId = await createShowtime();

        await createReservation(seatA);

        await createReservation(seatA, {
            showtimeId: anotherShowtimeId
        });

        const result = await releaseSeats(
            String(userId),
            requestData([seatA])
        );

        assert.equal(result.data.releasedSeats, 1);

        assert.equal(
            await findReservation(seatA),
            null
        );

        assert.ok(
            await findReservation(
                seatA,
                anotherShowtimeId
            )
        );
    });

    it("should reject an invalid user ID", async function () {

        await assert.rejects(
            () => releaseSeats(
                "invalid-user",
                requestData([seatA])
            ),
            (error) => error.statusCode === 401
        );
    });

    it("should reject an invalid showtime ID", async function () {

        await assert.rejects(
            () => releaseSeats(String(userId), {
                showtimeId: "invalid-showtime",
                seatIds: [String(seatA._id)]
            }),
            (error) => error.statusCode === 400
        );
    });

    it("should reject an invalid seat ID", async function () {

        await assert.rejects(
            () => releaseSeats(String(userId), {
                showtimeId: String(showtimeId),
                seatIds: ["invalid-seat"]
            }),
            (error) => error.statusCode === 400
        );
    });

    it("should reject duplicate seat IDs", async function () {

        await assert.rejects(
            () => releaseSeats(String(userId), {
                showtimeId: String(showtimeId),
                seatIds: [
                    String(seatA._id),
                    String(seatA._id)
                ]
            }),
            (error) => error.statusCode === 400
        );
    });

    it("should allow another user to hold a released seat", async function () {

        await holdSeats(
            String(userId),
            requestData([seatA])
        );

        const released = await releaseSeats(
            String(userId),
            requestData([seatA])
        );

        assert.equal(released.data.releasedSeats, 1);

        const held = await holdSeats(
            String(anotherUserId),
            requestData([seatA])
        );

        assert.equal(held.success, true);

        const reservation = await findReservation(seatA);

        assert.ok(reservation);
        assert.equal(reservation.status, "held");

        assert.equal(
            String(reservation.userId),
            String(anotherUserId)
        );
    });
});