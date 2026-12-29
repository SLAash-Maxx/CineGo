const assert = require("node:assert/strict");
const http = require("node:http");

const { Server } = require("socket.io");
const { io: createClient } = require("socket.io-client");

const {
    registerSeatSocket
} = require("../../sockets/seatSocket");

const {
    emitBookingUpdate
} = require("../../sockets/bookingEvents");

const {
    createBookingExpiryScheduler
} = require("../../services/bookingExpiryScheduler");

describe("Booking Socket.IO Integration Tests", function () {

    this.timeout(10000);

    const SHOWTIME_A = "507f1f77bcf86cd799439011";
    const SHOWTIME_B = "507f1f77bcf86cd799439012";

    let server;
    let io;
    let url;
    let clients;

    async function connectClient(showtimeId) {

        const client = createClient(url, {
            transports: ["websocket"],
            forceNew: true,
            reconnection: false,
            timeout: 2000,
            autoConnect: false
        });

        clients.push(client);

        await new Promise((resolve, reject) => {
            client.once("connect", resolve);
            client.once("connect_error", reject);
            client.connect();
        });

        if (showtimeId) {

            const result = await client
                .timeout(2000)
                .emitWithAck("showtime:join", {
                    showtimeId
                });

            assert.equal(result.success, true);
        }

        return client;
    }

    function waitForEvent(client, eventName) {

        return new Promise((resolve, reject) => {

            const timer = setTimeout(() => {

                client.off(eventName, handler);

                reject(
                    new Error(`Missing event: ${eventName}`)
                );

            }, 2000);

            function handler(payload) {
                clearTimeout(timer);
                resolve(payload);
            }

            client.once(eventName, handler);
        });
    }

    beforeEach(async function () {

        clients = [];

        server = http.createServer();

        io = new Server(server, {
            transports: ["websocket"]
        });

        io.on("connection", socket => {

            registerSeatSocket(socket, {

                validateShowtime: async id => ({
                    success: true,
                    data: { _id: id }
                })

            });
        });

        await new Promise(resolve => {
            server.listen(0, "127.0.0.1", resolve);
        });

        url = `http://127.0.0.1:${server.address().port}`;
    });

    afterEach(async function () {

        for (const client of clients) {
            client.disconnect();
        }

        await new Promise(resolve => {
            io.close(resolve);
        });
    });

    const actions = [
        ["created", "booking-created"],
        ["confirmed", "booking-confirmed"],
        ["cancelled", "release"],
        ["expired", "expiry"]
    ];

    for (const [action, reason] of actions) {

        it(`should broadcast ${action} and seat updates`, async function () {

            const client = await connectClient(SHOWTIME_A);

            const bookingEvent = waitForEvent(
                client,
                `booking:${action}`
            );

            const seatEvent = waitForEvent(
                client,
                "seats:updated"
            );

            assert.equal(
                emitBookingUpdate(io, SHOWTIME_A, action),
                true
            );

            const [booking, seats] = await Promise.all([
                bookingEvent,
                seatEvent
            ]);

            assert.deepEqual(booking, {
                showtimeId: SHOWTIME_A,
                action
            });

            assert.deepEqual(seats, {
                showtimeId: SHOWTIME_A,
                reason
            });
        });
    }

    it("should notify multiple customers in the same room", async function () {

        const first = await connectClient(SHOWTIME_A);
        const second = await connectClient(SHOWTIME_A);

        const events = [
            waitForEvent(first, "booking:created"),
            waitForEvent(second, "booking:created")
        ];

        emitBookingUpdate(io, SHOWTIME_A, "created");

        const results = await Promise.all(events);

        for (const result of results) {

            assert.deepEqual(result, {
                showtimeId: SHOWTIME_A,
                action: "created"
            });
        }
    });

    it("should isolate different showtime rooms", async function () {

        const first = await connectClient(SHOWTIME_A);
        const second = await connectClient(SHOWTIME_B);
        const outsider = await connectClient();

        let unexpectedEvents = 0;

        for (const client of [second, outsider]) {

            client.on("booking:cancelled", () => {
                unexpectedEvents++;
            });

            client.on("seats:updated", () => {
                unexpectedEvents++;
            });
        }

        const expected = waitForEvent(
            first,
            "booking:cancelled"
        );

        emitBookingUpdate(io, SHOWTIME_A, "cancelled");

        await expected;

        await new Promise(resolve => {
            setTimeout(resolve, 150);
        });

        assert.equal(unexpectedEvents, 0);
    });

    it("should normalize uppercase showtime IDs", async function () {

        const client = await connectClient(SHOWTIME_A);

        const event = waitForEvent(
            client,
            "booking:created"
        );

        emitBookingUpdate(
            io,
            SHOWTIME_A.toUpperCase(),
            "created"
        );

        assert.deepEqual(await event, {
            showtimeId: SHOWTIME_A,
            action: "created"
        });
    });

    it("should reject invalid showtime IDs", function () {

        assert.equal(
            emitBookingUpdate(io, "invalid-id", "created"),
            false
        );
    });

    it("should reject unsupported booking actions", function () {

        assert.equal(
            emitBookingUpdate(io, SHOWTIME_A, "invalid"),
            false
        );
    });

    it("should safely handle a missing Socket.IO server", function () {

        assert.equal(
            emitBookingUpdate(null, SHOWTIME_A, "created"),
            false
        );
    });

    it("should safely handle broadcast failures", function () {

        const brokenIo = {

            to() {
                throw new Error("Simulated socket failure");
            }
        };

        const logger = {
            error: () => {}
        };

        assert.equal(
            emitBookingUpdate(
                brokenIo,
                SHOWTIME_A,
                "created",
                logger
            ),
            false
        );
    });
    
    describe("Booking expiry notifications", function () {

        it("should notify customers after booking expiry", async function () {

            const client = await connectClient(SHOWTIME_A);

            const scheduler = createBookingExpiryScheduler({
                io,
                cleanup: async () => ({
                    expiredCount: 1,
                    affectedShowtimes: [SHOWTIME_A]
                })
            });

            const bookingEvent = waitForEvent(
                client,
                "booking:expired"
            );

            const seatEvent = waitForEvent(
                client,
                "seats:updated"
            );

            await scheduler.runCleanup();

            assert.deepEqual(await bookingEvent, {
                showtimeId: SHOWTIME_A,
                action: "expired"
            });

            assert.deepEqual(await seatEvent, {
                showtimeId: SHOWTIME_A,
                reason: "expiry"
            });
        });

        it("should notify every successful expiry in the same room", async function () {

            const client = await connectClient(SHOWTIME_A);

            const scheduler = createBookingExpiryScheduler({
                io,
                cleanup: async (now, { onExpired }) => {

                    await onExpired(SHOWTIME_A);
                    await onExpired(SHOWTIME_A);

                    return {
                        expiredCount: 2,
                        affectedShowtimes: [SHOWTIME_A]
                    };
                }
            });

            const received = [];

            client.on("booking:expired", event => {
                received.push(event);
            });

            await scheduler.runCleanup();

            await new Promise(resolve => {
                setTimeout(resolve, 150);
            });

            assert.equal(received.length, 2);
        });

        it("should preserve notifications after partial cleanup failure", async function () {

            const client = await connectClient(SHOWTIME_A);

            const scheduler = createBookingExpiryScheduler({
                io,
                cleanup: async (now, { onExpired }) => {

                    await onExpired(SHOWTIME_A);

                    throw new Error(
                        "Simulated partial cleanup failure"
                    );
                }
            });

            const event = waitForEvent(
                client,
                "booking:expired"
            );

            await scheduler.runCleanup();

            assert.deepEqual(await event, {
                showtimeId: SHOWTIME_A,
                action: "expired"
            });
        });

        it("should not notify when no bookings expire", async function () {

            const client = await connectClient(SHOWTIME_A);

            let received = 0;

            client.on("booking:expired", () => {
                received++;
            });

            client.on("seats:updated", () => {
                received++;
            });

            const scheduler = createBookingExpiryScheduler({
                io,
                cleanup: async () => ({
                    expiredCount: 0,
                    affectedShowtimes: []
                })
            });

            await scheduler.runCleanup();

            await new Promise(resolve => {
                setTimeout(resolve, 150);
            });

            assert.equal(received, 0);
        });

        it("should not notify when cleanup fails before expiry", async function () {

            const client = await connectClient(SHOWTIME_A);

            let received = 0;

            client.on("booking:expired", () => {
                received++;
            });

            client.on("seats:updated", () => {
                received++;
            });

            const scheduler = createBookingExpiryScheduler({
                io,
                cleanup: async () => {
                    throw new Error("Simulated database failure");
                }
            });

            await scheduler.runCleanup();

            await new Promise(resolve => {
                setTimeout(resolve, 150);
            });

            assert.equal(received, 0);
        });
    });
});