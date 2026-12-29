const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const express = require("express");
const request = require("supertest");

const Seat = require("../../models/Seat");
const SeatReservation = require("../../models/SeatReservation");

const {
    holdSelectedSeats,
    releaseSelectedSeats
} = require("../../controllers/seatReservationController");

const runTests =
    process.env.RUN_SEAT_CONTROLLER_TESTS === "1";

const describeDB = runTests ? describe : describe.skip;

describeDB("Seat Reservation Controller Integration Tests", function () {

    this.timeout(30000);

    const testDatabase =
        `cinego_seat_controller_test_${process.pid}_${Date.now()}`;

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

    // Isolated test application.
    // Never register this middleware in the real application.
    const testApp = express();

    testApp.use(express.json());

    testApp.use((req, res, next) => {

        const testUserId = req.get("x-test-user-id");

        if (testUserId) {
            req.user = {
                id: testUserId,
                role: "customer"
            };
        }

        next();
    });

    testApp.post(
        "/api/seats/hold",
        holdSelectedSeats
    );

    testApp.post(
        "/api/seats/release",
        releaseSelectedSeats
    );

    function requestData(seats) {
        return {
            showtimeId: String(showtimeId),
            seatIds: seats.map(
                (seat) => String(seat._id)
            )
        };
    }

    function hold(user, body) {
        return request(testApp)
            .post("/api/seats/hold")
            .set("x-test-user-id", String(user))
            .send(body);
    }

    function release(user, body) {
        return request(testApp)
            .post("/api/seats/release")
            .set("x-test-user-id", String(user))
            .send(body);
    }

    async function findReservation(seat) {
        return SeatReservation.findOne({
            showtimeId,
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

        // Explicitly create indexes in this isolated database.
        await Seat.createIndexes();
        await SeatReservation.createIndexes();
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
        showtimeId = objectId();
        userId = objectId();
        anotherUserId = objectId();

        await mongoose.connection
            .collection("halls")
            .insertOne({
                _id: hallId,
                name: "Controller Test Hall",
                status: "active"
            });

        await mongoose.connection
            .collection("showtimes")
            .insertOne({
                _id: showtimeId,
                hallId,
                status: "scheduled",
                startTime: new Date(
                    Date.now() + 60 * 60 * 1000
                ),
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

    // HOLD CONTROLLER TESTS

    it("should hold selected seats successfully", async function () {

        const response = await hold(
            userId,
            requestData([seatA, seatB])
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.equal(response.body.data.totalSeats, 2);

        assert.ok(
            new Date(
                response.body.data.expiresAt
            ).getTime() > Date.now()
        );

        const count = await SeatReservation.countDocuments({
            showtimeId,
            userId,
            status: "held"
        });

        assert.equal(count, 2);
    });

    it("should reject hold requests without an authenticated user", async function () {

        const response = await request(testApp)
            .post("/api/seats/hold")
            .send(requestData([seatA]));

        assert.equal(response.status, 401);
        assert.equal(response.body.success, false);

        assert.equal(
            await SeatReservation.countDocuments({}),
            0
        );
    });

    it("should reject invalid seat hold input", async function () {

        const response = await hold(userId, {
            showtimeId: String(showtimeId),
            seatIds: ["invalid-seat"]
        });

        assert.equal(response.status, 400);
        assert.equal(response.body.success, false);
    });

    it("should reject a missing showtime", async function () {

        const response = await hold(userId, {
            ...requestData([seatA]),
            showtimeId: String(objectId())
        });

        assert.equal(response.status, 404);
        assert.equal(response.body.success, false);
    });

    it("should use authenticated identity instead of body user ID", async function () {

        const response = await hold(userId, {
            ...requestData([seatA]),
            userId: String(anotherUserId)
        });

        assert.equal(response.status, 200);

        const reservation = await findReservation(seatA);

        assert.ok(reservation);

        assert.equal(
            String(reservation.userId),
            String(userId)
        );
    });

    it("should return conflict for an already held seat", async function () {

        const first = await hold(
            userId,
            requestData([seatA])
        );

        assert.equal(first.status, 200);

        const second = await hold(
            anotherUserId,
            requestData([seatA])
        );

        assert.equal(second.status, 409);
        assert.equal(second.body.success, false);

        const reservation = await findReservation(seatA);

        assert.equal(
            String(reservation.userId),
            String(userId)
        );
    });

    it("should prevent concurrent double seat reservations", async function () {

        const responses = await Promise.all([
            hold(userId, requestData([seatA])),
            hold(anotherUserId, requestData([seatA]))
        ]);

        const statuses = responses
            .map((response) => response.status)
            .sort((a, b) => a - b);

        assert.deepEqual(statuses, [200, 409]);

        assert.equal(
            await SeatReservation.countDocuments({
                showtimeId,
                seatId: seatA._id
            }),
            1
        );
    });

    // RELEASE CONTROLLER TESTS

    it("should release the authenticated user's held seat", async function () {

        const held = await hold(
            userId,
            requestData([seatA])
        );

        assert.equal(held.status, 200);

        const response = await release(
            userId,
            requestData([seatA])
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.equal(response.body.data.releasedSeats, 1);

        assert.equal(
            await findReservation(seatA),
            null
        );
    });

    it("should reject release requests without authentication", async function () {

        const held = await hold(
            userId,
            requestData([seatA])
        );

        assert.equal(held.status, 200);

        const response = await request(testApp)
            .post("/api/seats/release")
            .send(requestData([seatA]));

        assert.equal(response.status, 401);
        assert.equal(response.body.success, false);

        assert.ok(await findReservation(seatA));
    });

    it("should reject invalid seat release input", async function () {

        const response = await release(userId, {
            showtimeId: String(showtimeId),
            seatIds: []
        });

        assert.equal(response.status, 400);
        assert.equal(response.body.success, false);
    });

    it("should protect another user's held seat", async function () {

        const held = await hold(
            anotherUserId,
            requestData([seatA])
        );

        assert.equal(held.status, 200);

        const response = await release(
            userId,
            requestData([seatA])
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.data.releasedSeats, 0);
        assert.equal(response.body.data.notReleasedSeats, 1);

        const reservation = await findReservation(seatA);

        assert.equal(
            String(reservation.userId),
            String(anotherUserId)
        );
    });

    it("should prevent release using a forged body user ID", async function () {

        const held = await hold(
            anotherUserId,
            requestData([seatA])
        );

        assert.equal(held.status, 200);

        const response = await release(userId, {
            ...requestData([seatA]),
            userId: String(anotherUserId)
        });

        assert.equal(response.status, 200);
        assert.equal(response.body.data.releasedSeats, 0);

        const reservation = await findReservation(seatA);

        assert.ok(reservation);

        assert.equal(
            String(reservation.userId),
            String(anotherUserId)
        );
    });

    it("should protect booked seats from release", async function () {

        await SeatReservation.create({
            showtimeId,
            seatId: seatA._id,
            userId,
            status: "booked",
            expiresAt: null
        });

        const response = await release(
            userId,
            requestData([seatA])
        );

        assert.equal(response.status, 200);
        assert.equal(response.body.data.releasedSeats, 0);

        const reservation = await findReservation(seatA);

        assert.ok(reservation);
        assert.equal(reservation.status, "booked");
    });

    it("should allow another user to hold a released seat", async function () {

        const first = await hold(
            userId,
            requestData([seatA])
        );

        assert.equal(first.status, 200);

        const released = await release(
            userId,
            requestData([seatA])
        );

        assert.equal(released.status, 200);
        assert.equal(released.body.data.releasedSeats, 1);

        const second = await hold(
            anotherUserId,
            requestData([seatA])
        );

        assert.equal(second.status, 200);

        const reservation = await findReservation(seatA);

        assert.equal(
            String(reservation.userId),
            String(anotherUserId)
        );
    });


    // REAL-TIME SEAT HOLD EVENT TESTS

    describe("Real-time seat hold updates", function () {

        let events;

        beforeEach(function () {

            events = [];

            testApp.set("io", {

                to(room) {

                    return {
                        emit(event, payload) {

                            events.push({
                                room,
                                event,
                                payload
                            });
                        }
                    };
                }
            });
        });

        afterEach(function () {
            testApp.set("io", undefined);
        });

        it("should broadcast a successful seat hold to the correct room", async function () {

            const response = await hold(
                userId,
                requestData([seatA])
            );

            assert.equal(response.status, 200);

            assert.deepEqual(events, [
                {
                    room: `showtime:${showtimeId}`,
                    event: "seats:updated",
                    payload: {
                        showtimeId: String(showtimeId),
                        reason: "hold"
                    }
                }
            ]);

            const reservation =
                await findReservation(seatA);

            assert.ok(reservation);
            assert.equal(reservation.status, "held");
        });

        it("should not broadcast invalid hold requests", async function () {

            const response = await hold(userId, {
                showtimeId: String(showtimeId),
                seatIds: ["invalid-seat"]
            });

            assert.equal(response.status, 400);
            assert.equal(events.length, 0);
        });

        it("should not broadcast unauthenticated hold requests", async function () {

            const response = await request(testApp)
                .post("/api/seats/hold")
                .send(requestData([seatA]));

            assert.equal(response.status, 401);
            assert.equal(events.length, 0);
        });

        it("should not broadcast a conflicting seat hold", async function () {

            const first = await hold(
                userId,
                requestData([seatA])
            );

            assert.equal(first.status, 200);
            assert.equal(events.length, 1);

            const second = await hold(
                anotherUserId,
                requestData([seatA])
            );

            assert.equal(second.status, 409);
            assert.equal(events.length, 1);
        });

        it("should broadcast only once during concurrent double hold attempts", async function () {

            const responses = await Promise.all([
                hold(userId, requestData([seatA])),
                hold(anotherUserId, requestData([seatA]))
            ]);

            const statuses = responses
                .map(response => response.status)
                .sort((a, b) => a - b);

            assert.deepEqual(statuses, [200, 409]);
            assert.equal(events.length, 1);
        });

        it("should preserve a successful reservation when broadcasting fails", async function () {

            testApp.set("io", {
                to() {
                    throw new Error(
                        "Simulated socket failure"
                    );
                }
            });

            const response = await hold(
                userId,
                requestData([seatA])
            );

            assert.equal(response.status, 200);
            assert.equal(response.body.success, true);

            const reservation =
                await findReservation(seatA);

            assert.ok(reservation);
            assert.equal(reservation.status, "held");

            assert.equal(
                String(reservation.userId),
                String(userId)
            );
        });

    });


    // REAL-TIME SEAT RELEASE EVENT TESTS

    describe("Real-time seat release updates", function () {

        let events;

        beforeEach(function () {

            events = [];

            testApp.set("io", {
                to(room) {
                    return {
                        emit(event, payload) {
                            events.push({
                                room,
                                event,
                                payload
                            });
                        }
                    };
                }
            });
        });

        afterEach(function () {
            testApp.set("io", undefined);
        });

        async function prepareHold(
            owner = userId,
            seats = [seatA]
        ) {

            const response = await hold(
                owner,
                requestData(seats)
            );

            assert.equal(response.status, 200);

            // Ignore events from test preparation.
            events.length = 0;
        }

        it("should broadcast a successful seat release to the correct room", async function () {

            await prepareHold();

            const response = await release(
                userId,
                requestData([seatA])
            );

            assert.equal(response.status, 200);
            assert.equal(
                response.body.data.releasedSeats,
                1
            );

            assert.deepEqual(events, [
                {
                    room: `showtime:${showtimeId}`,
                    event: "seats:updated",
                    payload: {
                        showtimeId: String(showtimeId),
                        reason: "release"
                    }
                }
            ]);

            assert.equal(
                await findReservation(seatA),
                null
            );
        });

        it("should broadcast only once when releasing multiple seats", async function () {

            await prepareHold(
                userId,
                [seatA, seatB]
            );

            const response = await release(
                userId,
                requestData([seatA, seatB])
            );

            assert.equal(response.status, 200);
            assert.equal(
                response.body.data.releasedSeats,
                2
            );

            assert.equal(events.length, 1);
            assert.equal(
                events[0].payload.reason,
                "release"
            );
        });

        it("should not broadcast when no seats are released", async function () {

            const response = await release(
                userId,
                requestData([seatA])
            );

            assert.equal(response.status, 200);
            assert.equal(
                response.body.data.releasedSeats,
                0
            );

            assert.equal(events.length, 0);
        });

        it("should not broadcast when releasing another user's seat", async function () {

            await prepareHold(anotherUserId);

            const response = await release(
                userId,
                requestData([seatA])
            );

            assert.equal(response.status, 200);
            assert.equal(
                response.body.data.releasedSeats,
                0
            );

            assert.equal(events.length, 0);
            assert.ok(await findReservation(seatA));
        });

        it("should not broadcast invalid release requests", async function () {

            const response = await release(
                userId,
                {
                    showtimeId: String(showtimeId),
                    seatIds: []
                }
            );

            assert.equal(response.status, 400);
            assert.equal(events.length, 0);
        });

        it("should not broadcast unauthenticated release requests", async function () {

            await prepareHold();

            const response = await request(testApp)
                .post("/api/seats/release")
                .send(requestData([seatA]));

            assert.equal(response.status, 401);
            assert.equal(events.length, 0);

            assert.ok(await findReservation(seatA));
        });

        it("should not broadcast repeated release requests", async function () {

            await prepareHold();

            const first = await release(
                userId,
                requestData([seatA])
            );

            assert.equal(first.status, 200);
            assert.equal(events.length, 1);

            const second = await release(
                userId,
                requestData([seatA])
            );

            assert.equal(second.status, 200);
            assert.equal(
                second.body.data.releasedSeats,
                0
            );

            assert.equal(events.length, 1);
        });

        it("should preserve a successful release when broadcasting fails", async function () {

            await prepareHold();

            testApp.set("io", {
                to() {
                    throw new Error(
                        "Simulated release broadcast failure"
                    );
                }
            });

            const response = await release(
                userId,
                requestData([seatA])
            );

            assert.equal(response.status, 200);
            assert.equal(response.body.success, true);

            assert.equal(
                response.body.data.releasedSeats,
                1
            );

            assert.equal(
                await findReservation(seatA),
                null
            );
        });

        it("should broadcast partial releases while protecting other users' seats", async function () {

            await prepareHold(userId, [seatA]);

            await prepareHold(
                anotherUserId,
                [seatB]
            );

            const response = await release(
                userId,
                requestData([seatA, seatB])
            );

            assert.equal(response.status, 200);

            assert.equal(
                response.body.data.releasedSeats,
                1
            );

            assert.equal(
                response.body.data.notReleasedSeats,
                1
            );

            assert.equal(events.length, 1);

            assert.equal(
                events[0].payload.reason,
                "release"
            );

            assert.equal(
                await findReservation(seatA),
                null
            );

            const protectedSeat =
                await findReservation(seatB);

            assert.ok(protectedSeat);

            assert.equal(
                String(protectedSeat.userId),
                String(anotherUserId)
            );
        });

        it("should not broadcast when attempting to release a booked seat", async function () {

            await SeatReservation.create({
                showtimeId,
                seatId: seatA._id,
                userId,
                status: "booked",
                expiresAt: null
            });

            const response = await release(
                userId,
                requestData([seatA])
            );

            assert.equal(response.status, 200);

            assert.equal(
                response.body.data.releasedSeats,
                0
            );

            assert.equal(events.length, 0);

            const reservation =
                await findReservation(seatA);

            assert.ok(reservation);
            assert.equal(
                reservation.status,
                "booked"
            );
        });

    });



});