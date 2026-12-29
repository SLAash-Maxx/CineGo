const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const http = require("node:http");
const jwt = require("jsonwebtoken");

const { Server } = require("socket.io");

const {
    io: createClient
} = require("socket.io-client");

const User = require("../../models/User");

const {
    seatSocketAuth
} = require("../../middleware/seatSocketAuth");

const {
    registerSeatSocket
} = require("../../sockets/seatSocket");

const {
    emitSeatUpdate
} = require("../../sockets/seatEvents");

describe("Authenticated Seat Socket Integration", function () {

    this.timeout(15000);

    const customerId = "65f100000000000000000101";
    const adminId = "65f100000000000000000102";
    const inactiveId = "65f100000000000000000103";

    const showtimeA = "65f400000000000000000401";
    const showtimeB = "65f400000000000000000402";

    const secret = crypto.randomBytes(48).toString("hex");

    let server;
    let io;
    let url;
    let clients;
    let originalSecret;
    let originalFindById;

    function token(id, expiresIn = "1h") {
        return jwt.sign(
            { sub: id },
            secret,
            {
                algorithm: "HS256",
                expiresIn
            }
        );
    }

    function clientFor(auth = {}) {

        const client = createClient(url, {
            auth,
            transports: ["websocket"],
            autoConnect: false,
            reconnection: false,
            forceNew: true,
            timeout: 3000
        });

        clients.push(client);

        return client;
    }

    async function connect(auth = {}) {

        const client = clientFor(auth);

        await new Promise((resolve, reject) => {
            client.once("connect", resolve);
            client.once("connect_error", reject);
            client.connect();
        });

        return client;
    }

    async function expectRejected(auth, code) {

        const client = clientFor(auth);

        const error = await new Promise((resolve, reject) => {

            client.once("connect_error", resolve);

            client.once("connect", () => {
                reject(new Error("Unexpected connection"));
            });

            client.connect();
        });

        assert.equal(error.data.code, code);
        assert.equal(client.connected, false);
    }

    async function join(client, showtimeId) {

        return client
            .timeout(3000)
            .emitWithAck("showtime:join", {
                showtimeId
            });
    }

    function serverSocket(client) {
        return io.sockets.sockets.get(client.id);
    }

    beforeEach(async function () {

        clients = [];

        originalSecret = process.env.JWT_SECRET;
        originalFindById = User.findById;

        process.env.JWT_SECRET = secret;

        User.findById = async function (id) {

            if (String(id) === customerId) {
                return {
                    id: customerId,
                    role: "customer",
                    status: "active"
                };
            }

            if (String(id) === adminId) {
                return {
                    id: adminId,
                    role: "admin",
                    status: "active"
                };
            }

            if (String(id) === inactiveId) {
                return {
                    id: inactiveId,
                    role: "customer",
                    status: "inactive"
                };
            }

            return null;
        };

        server = http.createServer();

        io = new Server(server, {
            transports: ["websocket"]
        });

        io.use(seatSocketAuth);

        io.on("connection", (socket) => {

            registerSeatSocket(socket, {
                validateShowtime: async (id) => ({
                    success: [showtimeA, showtimeB].includes(id),
                    data: { _id: id },
                    message: "Invalid showtime"
                })
            });
        });

        await new Promise((resolve, reject) => {

            server.once("error", reject);

            server.listen(0, "127.0.0.1", resolve);
        });

        url = "http://127.0.0.1:" + server.address().port;
    });

    afterEach(async function () {

        for (const client of clients) {
            client.disconnect();
        }

        try {
            if (io) {
                await new Promise((resolve) => {
                    io.close(resolve);
                });
            }
        } finally {

            User.findById = originalFindById;

            if (originalSecret === undefined) {
                delete process.env.JWT_SECRET;
            } else {
                process.env.JWT_SECRET = originalSecret;
            }
        }
    });

    it("allows guests to join public showtime rooms", async function () {

        const client = await connect();

        const result = await join(client, showtimeA);

        assert.equal(result.success, true);
        assert.equal(serverSocket(client).data.user, null);
    });

    it("accepts authenticated customers", async function () {

        const client = await connect({
            token: token(customerId)
        });

        const result = await join(client, showtimeA);

        assert.equal(result.success, true);

        assert.deepEqual(serverSocket(client).data.user, {
            id: customerId,
            role: "customer"
        });
    });

    it("accepts authenticated administrators", async function () {

        const client = await connect({
            token: token(adminId)
        });

        assert.deepEqual(serverSocket(client).data.user, {
            id: adminId,
            role: "admin"
        });
    });

    it("rejects invalid socket tokens", async function () {

        await expectRejected(
            { token: "invalid-token" },
            "AUTH_INVALID"
        );
    });

    it("rejects expired socket tokens", async function () {

        await expectRejected(
            { token: token(customerId, -60) },
            "AUTH_EXPIRED"
        );
    });

    it("rejects inactive user connections", async function () {

        await expectRejected(
            { token: token(inactiveId) },
            "AUTH_ACCOUNT_UNAVAILABLE"
        );
    });

    it("ignores client-supplied roles and identities", async function () {

        const client = await connect({
            token: token(customerId),
            role: "admin",
            userId: adminId
        });

        assert.deepEqual(serverSocket(client).data.user, {
            id: customerId,
            role: "customer"
        });
    });

    it("disconnects authenticated sockets after token expiry", async function () {

        const shortToken = token(customerId, 4);

        const expiry = jwt.decode(shortToken).exp * 1000;

        const client = await connect({
            token: shortToken
        });

        assert.equal(client.connected, true);

        const reason = await new Promise((resolve, reject) => {

            const timeout = setTimeout(() => {
                reject(new Error("Socket remained connected after expiry"));
            }, 7000);

            client.once("disconnect", (value) => {
                clearTimeout(timeout);
                resolve(value);
            });
        });

        assert.equal(reason, "io server disconnect");
        assert.equal(client.connected, false);
        assert.ok(Date.now() >= expiry);
    });

    it("publishes only public seat availability information", async function () {

        const client = await connect();

        const result = await join(client, showtimeA);

        assert.equal(result.success, true);

        const received = new Promise((resolve, reject) => {

            const timeout = setTimeout(() => {
                reject(new Error("Seat update not received"));
            }, 3000);

            client.once("seats:updated", (payload) => {
                clearTimeout(timeout);
                resolve(payload);
            });
        });

        assert.equal(
            emitSeatUpdate(io, showtimeA, "hold"),
            true
        );

        const payload = await received;

        assert.deepEqual(payload, {
            showtimeId: showtimeA,
            reason: "hold"
        });
    });

    it("isolates authenticated customers in different showtime rooms", async function () {

        const customer = await connect({
            token: token(customerId)
        });

        const admin = await connect({
            token: token(adminId)
        });

        assert.equal(
            (await join(customer, showtimeA)).success,
            true
        );

        assert.equal(
            (await join(admin, showtimeB)).success,
            true
        );

        const customerEvents = [];
        const adminEvents = [];

        customer.on("seats:updated", (event) => {
            customerEvents.push(event);
        });

        admin.on("seats:updated", (event) => {
            adminEvents.push(event);
        });

        emitSeatUpdate(io, showtimeA, "release");

        await new Promise(
            (resolve) => setTimeout(resolve, 300)
        );

        assert.deepEqual(customerEvents, [
            {
                showtimeId: showtimeA,
                reason: "release"
            }
        ]);

        assert.equal(adminEvents.length, 0);
    });
});
