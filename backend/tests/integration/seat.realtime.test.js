
const assert = require("node:assert/strict");
const http = require("node:http");
const mongoose = require("mongoose");
const express = require("express");
const request = require("supertest");

const { Server } = require("socket.io");
const { io: createClient } = require("socket.io-client");

const Seat = require("../../models/Seat");
const SeatReservation = require("../../models/SeatReservation");

const {
    holdSelectedSeats,
    releaseSelectedSeats
} = require("../../controllers/seatReservationController");

const {
    registerSeatSocket
} = require("../../sockets/seatSocket");

const {
    createSeatExpiryScheduler
} = require("../../services/seatExpiryScheduler");

const runTests =
    process.env.RUN_SEAT_REALTIME_TESTS === "1";

const describeDB = runTests ? describe : describe.skip;

describeDB("Seat Real-time Database Integration Tests", function () {

    this.timeout(30000);

    const testDatabase =
        `cinego_seat_realtime_test_${process.pid}_${Date.now()}`;

    const mongoUri =
        `mongodb://127.0.0.1:27018/${testDatabase}` +
        "?replicaSet=rs0&directConnection=true";

    const objectId = () => new mongoose.Types.ObjectId();

    const wait = ms =>
        new Promise(resolve => setTimeout(resolve, ms));

    let app;
    let server;
    let io;
    let url;
    let clients;
    let scheduler;

    let hallId;
    let showtimeId;
    let anotherShowtimeId;
    let userId;
    let anotherUserId;
    let seatA;
    let seatB;

    async function connectCustomer(roomId) {

        const client = createClient(url, {
            transports: ["websocket"],
            forceNew: true,
            reconnection: false,
            autoConnect: false,
            timeout: 2000
        });

        const events = [];

        clients.push(client);

        client.on("seats:updated", payload => {
            events.push(payload);
        });

        await new Promise((resolve, reject) => {

            client.once("connect", resolve);
            client.once("connect_error", reject);

            client.connect();
        });

        const result = await client
            .timeout(2000)
            .emitWithAck("showtime:join", {
                showtimeId: String(roomId)
            });

        assert.equal(result.success, true);

        return { client, events };
    }

    async function waitForEvents(customer, count) {

        const deadline = Date.now() + 3000;

        while (
            customer.events.length < count &&
            Date.now() < deadline
        ) {
            await wait(20);
        }

        assert.ok(
            customer.events.length >= count,
            "Expected Socket.IO event was not received"
        );
    }

    function expectedEvent(reason, id = showtimeId) {

        return {
            showtimeId: String(id),
            reason
        };
    }

    function requestData(seats, id = showtimeId) {

        return {
            showtimeId: String(id),
            seatIds: seats.map(
                seat => String(seat._id)
            )
        };
    }

    function hold(user, seats) {

        return request(server)
            .post("/api/seats/hold")
            .set("x-test-user-id", String(user))
            .send(requestData(seats));
    }

    function release(user, seats) {

        return request(server)
            .post("/api/seats/release")
            .set("x-test-user-id", String(user))
            .send(requestData(seats));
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

        await Seat.createIndexes();
        await SeatReservation.createIndexes();
    });

    beforeEach(async function () {

        assert.equal(
            mongoose.connection.name,
            testDatabase
        );

        clients = [];
        scheduler = null;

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
        anotherShowtimeId = objectId();
        userId = objectId();
        anotherUserId = objectId();

        await mongoose.connection
            .collection("halls")
            .insertOne({
                _id: hallId,
                name: "Real-time Test Hall",
                status: "active"
            });

        await mongoose.connection
            .collection("showtimes")
            .insertMany([
                {
                    _id: showtimeId,
                    hallId,
                    status: "scheduled",
                    startTime: new Date(
                        Date.now() + 3600000
                    ),
                    ticketPrice: 1500
                },
                {
                    _id: anotherShowtimeId,
                    hallId,
                    status: "scheduled",
                    startTime: new Date(
                        Date.now() + 7200000
                    ),
                    ticketPrice: 1500
                }
            ]);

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

        app = express();

        app.use(express.json());

        // Test-only identity injection.
        // Never use this middleware in production.

        app.use((req, res, next) => {

            const testUserId =
                req.get("x-test-user-id");

            if (testUserId) {

                req.user = {
                    id: testUserId,
                    role: "customer"
                };
            }

            next();
        });

        app.post(
            "/api/seats/hold",
            holdSelectedSeats
        );

        app.post(
            "/api/seats/release",
            releaseSelectedSeats
        );

        server = http.createServer(app);

        io = new Server(server, {
            transports: ["websocket"]
        });

        app.set("io", io);

        io.on("connection", socket => {

            // Uses the actual database showtime validator.
            registerSeatSocket(socket);
        });

        await new Promise(resolve => {

            server.listen(
                0,
                "127.0.0.1",
                resolve
            );
        });

        url =
            `http://127.0.0.1:${server.address().port}`;
    });

    afterEach(async function () {

        if (scheduler) {
            scheduler.stop();
        }

        for (const client of clients || []) {
            client.disconnect();
        }

        if (io) {

            await new Promise(resolve => {
                io.close(resolve);
            });
        }

        io = null;
        server = null;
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

    it("should deliver committed hold updates to multiple customers", async function () {

        const first =
            await connectCustomer(showtimeId);

        const second =
            await connectCustomer(showtimeId);

        const response =
            await hold(userId, [seatA]);

        assert.equal(response.status, 200);

        await Promise.all([
            waitForEvents(first, 1),
            waitForEvents(second, 1)
        ]);

        assert.deepEqual(
            first.events,
            [expectedEvent("hold")]
        );

        assert.deepEqual(
            second.events,
            [expectedEvent("hold")]
        );

        const reservation =
            await findReservation(seatA);

        assert.ok(reservation);
        assert.equal(reservation.status, "held");

        assert.equal(
            String(reservation.userId),
            String(userId)
        );
    });

    it("should deliver committed release updates to customers", async function () {

        const customer =
            await connectCustomer(showtimeId);

        const held =
            await hold(userId, [seatA]);

        assert.equal(held.status, 200);

        await waitForEvents(customer, 1);

        const response =
            await release(userId, [seatA]);

        assert.equal(response.status, 200);

        assert.equal(
            response.body.data.releasedSeats,
            1
        );

        await waitForEvents(customer, 2);

        assert.deepEqual(customer.events, [
            expectedEvent("hold"),
            expectedEvent("release")
        ]);

        assert.equal(
            await findReservation(seatA),
            null
        );
    });

    it("should isolate updates between different showtime rooms", async function () {

        const first =
            await connectCustomer(showtimeId);

        const second =
            await connectCustomer(anotherShowtimeId);

        const response =
            await hold(userId, [seatA]);

        assert.equal(response.status, 200);

        await waitForEvents(first, 1);

        await wait(200);

        assert.deepEqual(
            first.events,
            [expectedEvent("hold")]
        );

        assert.equal(second.events.length, 0);
    });

    it("should broadcast only one update during concurrent double hold attempts", async function () {

        const customer =
            await connectCustomer(showtimeId);

        const responses = await Promise.all([
            hold(userId, [seatA]),
            hold(anotherUserId, [seatA])
        ]);

        const statuses = responses
            .map(response => response.status)
            .sort((a, b) => a - b);

        assert.deepEqual(statuses, [200, 409]);

        await waitForEvents(customer, 1);

        await wait(200);

        assert.deepEqual(
            customer.events,
            [expectedEvent("hold")]
        );

        assert.equal(
            await SeatReservation.countDocuments({
                showtimeId,
                seatId: seatA._id
            }),
            1
        );
    });

    it("should not broadcast invalid hold requests", async function () {

        const customer =
            await connectCustomer(showtimeId);

        const response = await request(server)
            .post("/api/seats/hold")
            .set("x-test-user-id", String(userId))
            .send({
                showtimeId: String(showtimeId),
                seatIds: ["invalid-seat"]
            });

        assert.equal(response.status, 400);

        await wait(200);

        assert.equal(customer.events.length, 0);

        assert.equal(
            await SeatReservation.countDocuments({}),
            0
        );
    });

    it("should not broadcast rolled back multi-seat holds", async function () {

        await SeatReservation.create({
            showtimeId,
            seatId: seatB._id,
            userId: anotherUserId,
            status: "held",
            expiresAt: new Date(
                Date.now() + 300000
            )
        });

        const customer =
            await connectCustomer(showtimeId);

        const response =
            await hold(userId, [seatA, seatB]);

        assert.equal(response.status, 409);

        await wait(200);

        assert.equal(customer.events.length, 0);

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

    it("should not broadcast unauthorized seat releases", async function () {

        const held =
            await hold(anotherUserId, [seatA]);

        assert.equal(held.status, 200);

        const customer =
            await connectCustomer(showtimeId);

        const response =
            await release(userId, [seatA]);

        assert.equal(response.status, 200);

        assert.equal(
            response.body.data.releasedSeats,
            0
        );

        await wait(200);

        assert.equal(customer.events.length, 0);

        const reservation =
            await findReservation(seatA);

        assert.ok(reservation);

        assert.equal(
            String(reservation.userId),
            String(anotherUserId)
        );
    });

    it("should deliver expiry updates after automatic cleanup", async function () {

        await SeatReservation.create({
            showtimeId,
            seatId: seatA._id,
            userId,
            status: "held",
            expiresAt: new Date(
                Date.now() - 60000
            )
        });

        const customer =
            await connectCustomer(showtimeId);

        const unrelatedCustomer =
            await connectCustomer(anotherShowtimeId);

        const errors = [];

        scheduler = createSeatExpiryScheduler({
            io,
            intervalMs: 60000,
            logger: {
                log: () => {},
                error: (...args) => {
                    errors.push(args);
                }
            }
        });

        await scheduler.start();

        await waitForEvents(customer, 1);

        await wait(200);

        assert.deepEqual(
            customer.events,
            [expectedEvent("expiry")]
        );

        assert.equal(
            unrelatedCustomer.events.length,
            0
        );

        assert.equal(errors.length, 0);

        assert.equal(
            await findReservation(seatA),
            null
        );
    });

    it("should protect booked and active seats during expiry cleanup", async function () {

        await SeatReservation.create([
            {
                showtimeId,
                seatId: seatA._id,
                userId,
                status: "booked",
                expiresAt: null
            },
            {
                showtimeId,
                seatId: seatB._id,
                userId: anotherUserId,
                status: "held",
                expiresAt: new Date(
                    Date.now() + 300000
                )
            }
        ]);

        const customer =
            await connectCustomer(showtimeId);

        const errors = [];

        scheduler = createSeatExpiryScheduler({
            io,
            intervalMs: 60000,
            logger: {
                log: () => {},
                error: (...args) => {
                    errors.push(args);
                }
            }
        });

        await scheduler.start();

        await wait(200);

        assert.equal(customer.events.length, 0);
        assert.equal(errors.length, 0);

        const booked =
            await findReservation(seatA);

        const active =
            await findReservation(seatB);

        assert.ok(booked);
        assert.ok(active);

        assert.equal(booked.status, "booked");
        assert.equal(active.status, "held");
    });

    it("should stop delivering updates after a customer leaves the room", async function () {

        const first =
            await connectCustomer(showtimeId);

        const second =
            await connectCustomer(showtimeId);

        const left = await second.client
            .timeout(2000)
            .emitWithAck("showtime:leave", {
                showtimeId: String(showtimeId)
            });

        assert.equal(left.success, true);

        const response =
            await hold(userId, [seatA]);

        assert.equal(response.status, 200);

        await waitForEvents(first, 1);

        await wait(200);

        assert.deepEqual(
            first.events,
            [expectedEvent("hold")]
        );

        assert.equal(second.events.length, 0);
    });
});
