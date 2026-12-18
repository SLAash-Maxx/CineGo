
const assert = require("node:assert/strict");
const http = require("node:http");

const { Server } = require("socket.io");
const { io: createClient } = require("socket.io-client");

const {
    registerSeatSocket,
    getShowtimeRoom
} = require("../../sockets/seatSocket");

describe("Seat Socket.IO Room Integration Tests", function () {

    this.timeout(10000);

    const SHOWTIME_A = "507f1f77bcf86cd799439011";
    const SHOWTIME_B = "507f1f77bcf86cd799439012";
    const MISSING = "507f1f77bcf86cd799439013";
    const CANCELLED = "507f1f77bcf86cd799439014";
    const STARTED = "507f1f77bcf86cd799439015";
    const DB_ERROR = "507f1f77bcf86cd799439016";

    let server;
    let io;
    let url;
    let clients;

    async function validateShowtime(id) {

        if (id === DB_ERROR) {
            throw new Error("Simulated database error");
        }

        if (id === MISSING) {
            return {
                success: false,
                message: "Showtime not found"
            };
        }

        if (id === CANCELLED) {
            return {
                success: false,
                message: "Showtime is not available"
            };
        }

        if (id === STARTED) {
            return {
                success: false,
                message: "Showtime has already started"
            };
        }

        return {
            success: true,
            data: { _id: id }
        };
    }

    async function connectClient() {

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

        return client;
    }

    function request(client, event, payload) {
        return client
            .timeout(2000)
            .emitWithAck(event, payload);
    }

    function join(client, showtimeId) {
        return request(client, "showtime:join", {
            showtimeId
        });
    }

    function leave(client, showtimeId) {
        return request(client, "showtime:leave", {
            showtimeId
        });
    }

    function roomMembers(showtimeId) {
        return io.sockets.adapter.rooms.get(
            getShowtimeRoom(showtimeId)
        );
    }

    beforeEach(async function () {

        clients = [];

        server = http.createServer();

        io = new Server(server, {
            transports: ["websocket"]
        });

        io.on("connection", (socket) => {

            registerSeatSocket(socket, {
                validateShowtime,
                logger: {
                    error: () => {}
                }
            });
        });

        await new Promise((resolve) => {
            server.listen(0, "127.0.0.1", resolve);
        });

        url = `http://127.0.0.1:${server.address().port}`;
    });

    afterEach(async function () {

        for (const client of clients) {
            client.disconnect();
        }

        await new Promise((resolve) => {
            io.close(resolve);
        });
    });

    it("should join a valid showtime room", async function () {

        const client = await connectClient();

        const result = await join(client, SHOWTIME_A);

        assert.equal(result.success, true);
        assert.equal(result.data.showtimeId, SHOWTIME_A);
        assert.equal(
            roomMembers(SHOWTIME_A).has(client.id),
            true
        );
    });

    it("should leave a showtime room", async function () {

        const client = await connectClient();

        await join(client, SHOWTIME_A);

        const result = await leave(client, SHOWTIME_A);

        assert.equal(result.success, true);
        assert.equal(roomMembers(SHOWTIME_A), undefined);
    });

    it("should reject an invalid showtime ID", async function () {

        const client = await connectClient();

        const result = await join(client, "invalid-id");

        assert.equal(result.success, false);
        assert.equal(result.message, "Invalid showtime ID");
    });

    it("should reject a missing request payload", async function () {

        const client = await connectClient();

        const result = await request(
            client,
            "showtime:join",
            null
        );

        assert.equal(result.success, false);
    });

    it("should reject a missing showtime", async function () {

        const client = await connectClient();

        const result = await join(client, MISSING);

        assert.equal(result.success, false);
        assert.equal(result.message, "Showtime not found");
        assert.equal(roomMembers(MISSING), undefined);
    });

    it("should reject a cancelled showtime", async function () {

        const client = await connectClient();

        const result = await join(client, CANCELLED);

        assert.equal(result.success, false);
        assert.equal(roomMembers(CANCELLED), undefined);
    });

    it("should reject an already started showtime", async function () {

        const client = await connectClient();

        const result = await join(client, STARTED);

        assert.equal(result.success, false);
        assert.equal(roomMembers(STARTED), undefined);
    });

    it("should normalize uppercase showtime IDs", async function () {

        const client = await connectClient();

        const result = await join(
            client,
            SHOWTIME_A.toUpperCase()
        );

        assert.equal(result.success, true);
        assert.equal(result.data.showtimeId, SHOWTIME_A);
        assert.equal(
            roomMembers(SHOWTIME_A).has(client.id),
            true
        );
    });

    it("should support multiple customers in one room", async function () {

        const first = await connectClient();
        const second = await connectClient();

        await join(first, SHOWTIME_A);
        await join(second, SHOWTIME_A);

        assert.equal(roomMembers(SHOWTIME_A).size, 2);
    });

    it("should isolate different showtime rooms", async function () {

        const first = await connectClient();
        const second = await connectClient();

        await join(first, SHOWTIME_A);
        await join(second, SHOWTIME_B);

        assert.equal(
            roomMembers(SHOWTIME_A).has(first.id),
            true
        );

        assert.equal(
            roomMembers(SHOWTIME_A).has(second.id),
            false
        );

        assert.equal(
            roomMembers(SHOWTIME_B).has(second.id),
            true
        );
    });

    it("should safely handle repeated room joins", async function () {

        const client = await connectClient();

        await join(client, SHOWTIME_A);
        await join(client, SHOWTIME_A);

        assert.equal(roomMembers(SHOWTIME_A).size, 1);
    });

    it("should safely handle repeated room leaves", async function () {

        const client = await connectClient();

        await join(client, SHOWTIME_A);
        await leave(client, SHOWTIME_A);

        const result = await leave(client, SHOWTIME_A);

        assert.equal(result.success, true);
        assert.equal(roomMembers(SHOWTIME_A), undefined);
    });

    it("should reject invalid leave requests", async function () {

        const client = await connectClient();

        const result = await leave(client, "invalid-id");

        assert.equal(result.success, false);
    });

    it("should remove room membership after disconnect", async function () {

        const client = await connectClient();

        await join(client, SHOWTIME_A);

        const socket = io.sockets.sockets.get(client.id);

        const disconnected = new Promise((resolve) => {
            socket.once("disconnect", resolve);
        });

        client.disconnect();

        await disconnected;

        assert.equal(roomMembers(SHOWTIME_A), undefined);
    });

    it("should handle database errors without exposing details", async function () {

        const client = await connectClient();

        const result = await join(client, DB_ERROR);

        assert.equal(result.success, false);
        assert.equal(
            result.message,
            "Failed to join showtime room"
        );

        assert.equal(roomMembers(DB_ERROR), undefined);
    });

    it("should process join and leave in arrival order", async function () {

        const client = await connectClient();

        const results = await Promise.all([
            join(client, SHOWTIME_A),
            leave(client, SHOWTIME_A)
        ]);

        assert.equal(results[0].success, true);
        assert.equal(results[1].success, true);
        assert.equal(roomMembers(SHOWTIME_A), undefined);
    });
});
