const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { EventEmitter } = require("node:events");
const jwt = require("jsonwebtoken");

const User = require("../../models/User");

const {
    seatSocketAuth
} = require("../../middleware/seatSocketAuth");

describe("Seat Socket Authentication", function () {

    const userId = "65f100000000000000000101";

    const secret =
        crypto.randomBytes(48).toString("hex");

    let originalSecret;
    let originalFindById;
    let account;
    let sockets;
    let lookupCount;

    function createToken(payload = {}, expiresIn = "1h") {

        return jwt.sign(
            {
                sub: userId,
                role: "customer",
                ...payload
            },
            secret,
            {
                algorithm: "HS256",
                expiresIn
            }
        );
    }

    async function authenticate(auth = {}) {

        const socket = new EventEmitter();

        socket.handshake = { auth };

        socket.data = {};

        socket.disconnect = function () {
            socket.emit("disconnect");
        };

        sockets.push(socket);

        const callbacks = [];

        await seatSocketAuth(socket, (error) => {
            callbacks.push(error);
        });

        assert.equal(
            callbacks.length,
            1,
            "Middleware must call next exactly once"
        );

        return {
            socket,
            error: callbacks[0]
        };
    }

    async function expectRejection(auth, code) {

        const result = await authenticate(auth);

        assert.ok(result.error);

        assert.equal(
            result.error.data.code,
            code
        );

        assert.equal(result.socket.data.user, null);

        assert.equal(
            result.socket.data.authExpiresAt,
            null
        );

        return result;
    }

    beforeEach(function () {

        sockets = [];
        lookupCount = 0;

        originalSecret = process.env.JWT_SECRET;
        originalFindById = User.findById;

        process.env.JWT_SECRET = secret;

        account = {
            id: userId,
            role: "customer",
            status: "active"
        };

        User.findById = async function (id) {

            lookupCount++;

            return String(id) === userId
                ? account
                : null;
        };
    });

    afterEach(function () {

        for (const socket of sockets) {
            socket.emit("disconnect");
        }

        User.findById = originalFindById;

        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalSecret;
        }
    });

    it("allows guests to access public seat updates", async function () {

        const result = await authenticate();

        assert.equal(result.error, undefined);
        assert.equal(result.socket.data.user, null);
        assert.equal(result.socket.data.authExpiresAt, null);
        assert.equal(lookupCount, 0);
    });

    it("authenticates an active customer", async function () {

        const result = await authenticate({
            token: createToken()
        });

        assert.equal(result.error, undefined);

        assert.deepEqual(result.socket.data.user, {
            id: userId,
            role: "customer"
        });

        assert.ok(
            result.socket.data.authExpiresAt > Date.now()
        );

        assert.equal(
            Object.isFrozen(result.socket.data.user),
            true
        );

        assert.equal(lookupCount, 1);
    });

    it("authenticates an active administrator", async function () {

        account.role = "admin";

        const result = await authenticate({
            token: createToken()
        });

        assert.equal(result.error, undefined);
        assert.equal(result.socket.data.user.role, "admin");
        assert.equal(result.socket.data.user.id, userId);
    });

    it("rejects invalid JWT tokens", async function () {

        await expectRejection(
            { token: "invalid-token" },
            "AUTH_INVALID"
        );

        assert.equal(lookupCount, 0);
    });

    it("rejects expired JWT tokens", async function () {

        await expectRejection(
            { token: createToken({}, -60) },
            "AUTH_EXPIRED"
        );

        assert.equal(lookupCount, 0);
    });

    it("rejects empty authentication tokens", async function () {

        await expectRejection(
            { token: "   " },
            "AUTH_INVALID"
        );
    });

    it("rejects non-string authentication tokens", async function () {

        await expectRejection(
            { token: 12345 },
            "AUTH_INVALID"
        );
    });

    it("rejects oversized authentication tokens", async function () {

        await expectRejection(
            { token: "a".repeat(8193) },
            "AUTH_INVALID"
        );

        assert.equal(lookupCount, 0);
    });

    it("rejects inactive accounts", async function () {

        account.status = "inactive";

        await expectRejection(
            { token: createToken() },
            "AUTH_ACCOUNT_UNAVAILABLE"
        );
    });

    it("rejects missing accounts", async function () {

        account = null;

        await expectRejection(
            { token: createToken() },
            "AUTH_ACCOUNT_UNAVAILABLE"
        );
    });

    it("uses the database role instead of client claims", async function () {

        const result = await authenticate({
            token: createToken({ role: "admin" }),
            role: "admin",
            userId: "65f100000000000000000999"
        });

        assert.equal(result.error, undefined);

        assert.deepEqual(result.socket.data.user, {
            id: userId,
            role: "customer"
        });
    });

    it("handles database failures without exposing details", async function () {

        User.findById = async function () {
            throw new Error("Internal database failure");
        };

        const result = await expectRejection(
            { token: createToken() },
            "AUTH_UNAVAILABLE"
        );

        assert.equal(
            result.error.message,
            "Authentication unavailable"
        );
    });

    it("rejects authentication when JWT secret is missing", async function () {

        const token = createToken();

        delete process.env.JWT_SECRET;

        await expectRejection(
            { token },
            "AUTH_UNAVAILABLE"
        );

        assert.equal(lookupCount, 0);
    });

    it("rejects tokens without an expiration time", async function () {

        const token = jwt.sign(
            { sub: userId },
            secret,
            { algorithm: "HS256" }
        );

        await expectRejection(
            { token },
            "AUTH_INVALID"
        );

        assert.equal(lookupCount, 0);
    });
});
