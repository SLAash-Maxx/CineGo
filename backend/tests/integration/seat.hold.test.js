const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const Seat = require("../../models/Seat");
const SeatReservation = require("../../models/SeatReservation");

const {
    holdSeats,
    HOLD_DURATION
} = require("../../services/seatHoldService");

const runTests =
    process.env.RUN_SEAT_HOLD_TESTS === "1";

const describeDB = runTests ? describe : describe.skip;

describeDB("Atomic Seat Hold Integration Tests", function () {

    this.timeout(30000);

    const testDatabase =
        `cinego_seat_hold_test_${process.pid}_${Date.now()}`;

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

    async function createShowtime(targetHallId = hallId) {
        const id = objectId();

        await mongoose.connection.collection("showtimes").insertOne({
            _id: id,
            hallId: targetHallId,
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

    async function createReservation(seat, status, expiresAt) {
        return SeatReservation.create({
            showtimeId,
            seatId: seat._id,
            userId: anotherUserId,
            status,
            expiresAt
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

        await Seat.init();
        await SeatReservation.init();
    });

    beforeEach(async function () {

        await SeatReservation.deleteMany({});
        await Seat.deleteMany({});

        await mongoose.connection.collection("halls").deleteMany({});
        await mongoose.connection.collection("showtimes").deleteMany({});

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

    it("should hold a single seat", async function () {

        const result = await holdSeats(
            String(userId),
            requestData([seatA])
        );

        assert.equal(result.success, true);
        assert.equal(result.data.totalSeats, 1);

        const reservation = await SeatReservation.findOne({
            showtimeId,
            seatId: seatA._id
        });

        assert.ok(reservation);
        assert.equal(reservation.status, "held");
        assert.equal(String(reservation.userId), String(userId));
    });

    it("should hold multiple seats atomically", async function () {

        const result = await holdSeats(
            String(userId),
            requestData([seatA, seatB])
        );

        assert.equal(result.success, true);
        assert.equal(result.data.totalSeats, 2);

        const count = await SeatReservation.countDocuments({
            showtimeId,
            userId,
            status: "held"
        });

        assert.equal(count, 2);
    });

    it("should set the hold expiry within five minutes", async function () {

        const before = Date.now();

        const result = await holdSeats(
            String(userId),
            requestData([seatA])
        );

        const expiresAt = new Date(
            result.data.expiresAt
        ).getTime();

        assert.ok(expiresAt >= before + HOLD_DURATION);
        assert.ok(expiresAt <= Date.now() + HOLD_DURATION);
    });

    it("should reject an invalid user ID", async function () {

        await assert.rejects(
            () => holdSeats("invalid-user", requestData([seatA])),
            (error) => error.statusCode === 401
        );
    });

    it("should reject an invalid seat ID", async function () {

        await assert.rejects(
            () => holdSeats(String(userId), {
                showtimeId: String(showtimeId),
                seatIds: ["invalid-seat"]
            }),
            (error) => error.statusCode === 400
        );
    });

    it("should reject an unavailable seat", async function () {

        await Seat.updateOne(
            { _id: seatA._id },
            { $set: { status: "unavailable" } }
        );

        await assert.rejects(
            () => holdSeats(String(userId), requestData([seatA])),
            (error) => error.statusCode === 409
        );
    });


    it("should reject mixed hall seats without partial holds", async function () {
        const foreignHallId = objectId();

        await mongoose.connection.collection("halls").insertOne({
            _id: foreignHallId,
            name: "Foreign Test Hall",
            status: "active"
        });

        const foreignSeat = await Seat.create({
            hallId: foreignHallId,
            row: "B",
            seatNumber: 7,
            seatType: "standard",
            status: "active"
        });

        await assert.rejects(
            () => holdSeats(
                String(userId),
                requestData([seatA, foreignSeat])
            ),
            (error) => error.statusCode === 409
        );

        const reservationCount =
            await SeatReservation.countDocuments({
                showtimeId,
                seatId: {
                    $in: [seatA._id, foreignSeat._id]
                }
            });

        assert.equal(reservationCount, 0);
    });

    it("should reject a seat belonging to another hall", async function () {

        const foreignSeat = await Seat.create({
            hallId: objectId(),
            row: "B",
            seatNumber: 1,
            status: "active"
        });

        await assert.rejects(
            () => holdSeats(
                String(userId),
                requestData([foreignSeat])
            ),
            (error) => error.statusCode === 409
        );
    });

    it("should reject an already held seat", async function () {

        await createReservation(
            seatA,
            "held",
            new Date(Date.now() + HOLD_DURATION)
        );

        await assert.rejects(
            () => holdSeats(String(userId), requestData([seatA])),
            (error) => error.statusCode === 409
        );

        const reservation = await SeatReservation.findOne({
            showtimeId,
            seatId: seatA._id
        });

        assert.equal(
            String(reservation.userId),
            String(anotherUserId)
        );
    });

    it("should reject an already booked seat", async function () {

        await createReservation(seatA, "booked", null);

        await assert.rejects(
            () => holdSeats(String(userId), requestData([seatA])),
            (error) => error.statusCode === 409
        );

        const reservation = await SeatReservation.findOne({
            showtimeId,
            seatId: seatA._id
        });

        assert.equal(reservation.status, "booked");
    });

    it("should allow an expired reservation to be held again", async function () {

        await createReservation(
            seatA,
            "held",
            new Date(Date.now() - 60000)
        );

        const result = await holdSeats(
            String(userId),
            requestData([seatA])
        );

        assert.equal(result.success, true);

        const reservation = await SeatReservation.findOne({
            showtimeId,
            seatId: seatA._id
        });

        assert.equal(String(reservation.userId), String(userId));
        assert.equal(reservation.status, "held");
        assert.ok(reservation.expiresAt.getTime() > Date.now());

        assert.equal(
            await SeatReservation.countDocuments({
                showtimeId,
                seatId: seatA._id
            }),
            1
        );
    });

    it("should allow only one identical multi-seat hold", async function () {

        const users = [userId, anotherUserId];

        const results = await Promise.allSettled([
            holdSeats(
                String(userId),
                requestData([seatA, seatB])
            ),
            holdSeats(
                String(anotherUserId),
                requestData([seatB, seatA])
            )
        ]);

        const successful = results.filter(
            (result) => result.status === "fulfilled"
        );

        const failed = results.filter(
            (result) => result.status === "rejected"
        );

        assert.equal(successful.length, 1);
        assert.equal(failed.length, 1);
        assert.equal(failed[0].reason.statusCode, 409);
        assert.equal(successful[0].value.data.totalSeats, 2);

        const winner = users[
            results.findIndex(
                (result) => result.status === "fulfilled"
            )
        ];

        const reservations = await SeatReservation.find({
            showtimeId
        }).lean();

        assert.equal(reservations.length, 2);

        assert.deepEqual(
            reservations.map(
                (item) => String(item.seatId)
            ).sort(),
            [String(seatA._id), String(seatB._id)].sort()
        );

        for (const reservation of reservations) {
            assert.equal(
                String(reservation.userId),
                String(winner)
            );

            assert.equal(reservation.status, "held");
        }
    });

    it("should prevent partial overlapping holds", async function () {

        const results = await Promise.allSettled([
            holdSeats(
                String(userId),
                requestData([seatA, seatB])
            ),
            holdSeats(
                String(anotherUserId),
                requestData([seatB])
            )
        ]);

        const successful = results.filter(
            (result) => result.status === "fulfilled"
        );

        const failed = results.filter(
            (result) => result.status === "rejected"
        );

        assert.equal(successful.length, 1);
        assert.equal(failed.length, 1);
        assert.equal(failed[0].reason.statusCode, 409);

        const firstWon =
            results[0].status === "fulfilled";

        const winner = firstWon
            ? userId
            : anotherUserId;

        const expectedSeats = firstWon
            ? [String(seatA._id), String(seatB._id)]
            : [String(seatB._id)];

        const reservations = await SeatReservation.find({
            showtimeId
        }).lean();

        assert.equal(
            reservations.length,
            expectedSeats.length
        );

        assert.equal(
            successful[0].value.data.totalSeats,
            expectedSeats.length
        );

        assert.deepEqual(
            reservations.map(
                (item) => String(item.seatId)
            ).sort(),
            expectedSeats.sort()
        );

        for (const reservation of reservations) {
            assert.equal(
                String(reservation.userId),
                String(winner)
            );

            assert.equal(reservation.status, "held");
        }
    });

    it("should allow independent concurrent holds", async function () {

        const results = await Promise.allSettled([
            holdSeats(
                String(userId),
                requestData([seatA])
            ),
            holdSeats(
                String(anotherUserId),
                requestData([seatB])
            )
        ]);

        for (const result of results) {
            if (result.status === "rejected") {
                throw result.reason;
            }

            assert.equal(result.value.success, true);
            assert.equal(result.value.data.totalSeats, 1);
        }

        const reservations = await SeatReservation.find({
            showtimeId
        }).lean();

        assert.equal(reservations.length, 2);

        const firstSeat = reservations.find(
            (item) =>
                String(item.seatId) === String(seatA._id)
        );

        const secondSeat = reservations.find(
            (item) =>
                String(item.seatId) === String(seatB._id)
        );

        assert.ok(firstSeat);
        assert.ok(secondSeat);

        assert.equal(
            String(firstSeat.userId),
            String(userId)
        );

        assert.equal(
            String(secondSeat.userId),
            String(anotherUserId)
        );

        assert.equal(firstSeat.status, "held");
        assert.equal(secondSeat.status, "held");
    });

    it("should prevent concurrent double reservations", async function () {

        const results = await Promise.allSettled([
            holdSeats(String(userId), requestData([seatA])),
            holdSeats(String(anotherUserId), requestData([seatA]))
        ]);

        const successful = results.filter(
            (result) => result.status === "fulfilled"
        );

        const failed = results.filter(
            (result) => result.status === "rejected"
        );

        assert.equal(successful.length, 1);
        assert.equal(failed.length, 1);
        assert.equal(failed[0].reason.statusCode, 409);

        const count = await SeatReservation.countDocuments({
            showtimeId,
            seatId: seatA._id
        });

        assert.equal(count, 1);
    });

    it("should roll back all changes when one seat cannot be held", async function () {

        const sortedSeats = [seatA, seatB].sort(
            (a, b) => String(a._id).localeCompare(String(b._id))
        );

        const freeSeat = sortedSeats[0];
        const bookedSeat = sortedSeats[1];

        await createReservation(bookedSeat, "booked", null);

        await assert.rejects(
            () => holdSeats(
                String(userId),
                requestData([freeSeat, bookedSeat])
            ),
            (error) => error.statusCode === 409
        );

        const freeSeatReservation = await SeatReservation.findOne({
            showtimeId,
            seatId: freeSeat._id
        });

        assert.equal(freeSeatReservation, null);

        const existingReservation = await SeatReservation.findOne({
            showtimeId,
            seatId: bookedSeat._id
        });

        assert.equal(existingReservation.status, "booked");

        assert.equal(
            await SeatReservation.countDocuments({ showtimeId }),
            1
        );
    });

    it("should allow the same seat for different showtimes", async function () {

        const anotherShowtimeId = await createShowtime();

        await holdSeats(
            String(userId),
            requestData([seatA])
        );

        await holdSeats(
            String(anotherUserId),
            requestData([seatA], anotherShowtimeId)
        );

        const count = await SeatReservation.countDocuments({
            seatId: seatA._id,
            status: "held"
        });

        assert.equal(count, 2);
    });

    it("should protect an expired booking-linked reservation", async function () {

        const bookingId = objectId();

        await SeatReservation.create({
            showtimeId,
            seatId: seatA._id,
            userId: anotherUserId,
            bookingId,
            status: "held",
            expiresAt: new Date(Date.now() - 60000)
        });

        await assert.rejects(
            () => holdSeats(
                String(userId),
                requestData([seatA])
            ),
            (error) => error.statusCode === 409
        );

        const reservation = await SeatReservation.findOne({
            showtimeId,
            seatId: seatA._id
        });

        assert.ok(reservation);

        assert.equal(
            String(reservation.bookingId),
            String(bookingId)
        );

        assert.equal(
            String(reservation.userId),
            String(anotherUserId)
        );

        assert.equal(reservation.status, "held");
    });

    it("should protect a held reservation with null expiry", async function () {

        await createReservation(
            seatA,
            "held",
            null
        );

        await assert.rejects(
            () => holdSeats(
                String(userId),
                requestData([seatA])
            ),
            (error) => error.statusCode === 409
        );

        const reservation = await SeatReservation.findOne({
            showtimeId,
            seatId: seatA._id
        });

        assert.ok(reservation);
        assert.equal(reservation.expiresAt, null);

        assert.equal(
            String(reservation.userId),
            String(anotherUserId)
        );
    });

    it("should protect a held reservation with missing expiry", async function () {

        await SeatReservation.collection.insertOne({
            showtimeId,
            seatId: seatA._id,
            userId: anotherUserId,
            status: "held"
        });

        await assert.rejects(
            () => holdSeats(
                String(userId),
                requestData([seatA])
            ),
            (error) => error.statusCode === 409
        );

        const reservation =
            await SeatReservation.collection.findOne({
                showtimeId,
                seatId: seatA._id
            });

        assert.ok(reservation);

        assert.equal(
            String(reservation.userId),
            String(anotherUserId)
        );

        assert.equal(
            Object.hasOwn(reservation, "expiresAt"),
            false
        );
    });
});