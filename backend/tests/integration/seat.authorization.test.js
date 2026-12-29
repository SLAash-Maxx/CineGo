const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");
const request = require("supertest");
const jwt = require("jsonwebtoken");

const User = require("../../models/User");
const seatRoutes = require("../../routes/seatRoutes");

const app = express();

app.use(express.json());
app.use("/api/seats", seatRoutes);

describe("Seat API authorization", function () {

    const customerId = "65f100000000000000000101";
    const seatId = "65f500000000000000000501";
    const hallId = "65f200000000000000000201";
    const showtimeId = "65f400000000000000000401";

    const secret = crypto.randomBytes(48).toString("hex");

    const reservation = {
        showtimeId,
        seatIds: [seatId]
    };

    const seat = {
        hallId,
        row: "A",
        seatNumber: 1,
        seatType: "standard",
        status: "active"
    };

    let originalFindById;
    let originalSecret;
    let account;

    function createToken(options = {}) {
        return jwt.sign(
            {
                sub: customerId,
                role: "customer",
                ...options
            },
            secret,
            {
                algorithm: "HS256",
                expiresIn: "1h"
            }
        );
    }

    function bearer(token = createToken()) {
        return "Bearer " + token;
    }

    beforeEach(function () {

        originalSecret = process.env.JWT_SECRET;
        originalFindById = User.findById;

        process.env.JWT_SECRET = secret;

        account = {
            id: customerId,
            role: "customer",
            status: "active"
        };

        User.findById = async function (id) {
            return String(id) === customerId
                ? account
                : null;
        };
    });

    afterEach(function () {

        User.findById = originalFindById;

        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalSecret;
        }
    });

    it("should prevent customers from creating seats", async function () {

        const response = await request(app)
            .post("/api/seats")
            .set("Authorization", bearer())
            .send(seat);

        assert.equal(response.status, 403);
        assert.equal(response.body.success, false);
    });

    it("should prevent customers from retrieving admin seat details", async function () {

        const response = await request(app)
            .get("/api/seats/" + seatId)
            .set("Authorization", bearer());

        assert.equal(response.status, 403);
        assert.equal(response.body.success, false);
    });

    it("should prevent customers from updating seats", async function () {

        const response = await request(app)
            .put("/api/seats/" + seatId)
            .set("Authorization", bearer())
            .send({
                seatType: "premium"
            });

        assert.equal(response.status, 403);
        assert.equal(response.body.success, false);
    });

    it("should prevent customers from deleting seats", async function () {

        const response = await request(app)
            .delete("/api/seats/" + seatId)
            .set("Authorization", bearer());

        assert.equal(response.status, 403);
        assert.equal(response.body.success, false);
    });

    it("should use the stored account role for admin authorization", async function () {

        const response = await request(app)
            .post("/api/seats")
            .set(
                "Authorization",
                bearer(createToken({ role: "admin" }))
            )
            .send({
                ...seat,
                role: "admin"
            });

        assert.equal(response.status, 403);
        assert.equal(response.body.success, false);
    });

    it("should reject seat holds from inactive accounts", async function () {

        account.status = "inactive";

        const response = await request(app)
            .post("/api/seats/hold")
            .set("Authorization", bearer())
            .send(reservation);

        assert.equal(response.status, 401);
        assert.equal(response.body.success, false);
    });

    it("should reject seat releases from inactive accounts", async function () {

        account.status = "inactive";

        const response = await request(app)
            .post("/api/seats/release")
            .set("Authorization", bearer())
            .send(reservation);

        assert.equal(response.status, 401);
        assert.equal(response.body.success, false);
    });

    it("should reject invalid tokens on admin seat routes", async function () {

        const response = await request(app)
            .post("/api/seats")
            .set("Authorization", "Bearer invalid-token")
            .send(seat);

        assert.equal(response.status, 401);
        assert.equal(response.body.success, false);
    });

    it("should reject expired tokens on reservation routes", async function () {

        const expiredToken = jwt.sign(
            { sub: customerId },
            secret,
            {
                algorithm: "HS256",
                expiresIn: -60
            }
        );

        const response = await request(app)
            .post("/api/seats/hold")
            .set("Authorization", bearer(expiredToken))
            .send(reservation);

        assert.equal(response.status, 401);
        assert.equal(response.body.success, false);
    });
});
