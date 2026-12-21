const assert = require("node:assert/strict");
const request = require("supertest");
const app = require("../../app");

describe("Protected Seat Reservation Routes", () => {

    const validBody = {
        showtimeId: "507f1f77bcf86cd799439011",
        seatIds: [
            "507f1f77bcf86cd799439012"
        ]
    };

    it("should block seat holding until authentication is configured", async () => {

        const response = await request(app)
            .post("/api/seats/hold")
            .send(validBody);

        assert.equal(response.status, 503);
        assert.equal(response.body.success, false);

        assert.equal(
            response.body.message,
            "Customer authentication is not configured"
        );
    });

    it("should block seat release until authentication is configured", async () => {

        const response = await request(app)
            .post("/api/seats/release")
            .send(validBody);

        assert.equal(response.status, 503);
        assert.equal(response.body.success, false);
    });

    it("should not trust a user ID supplied in the request body", async () => {

        const response = await request(app)
            .post("/api/seats/hold")
            .send({
                ...validBody,
                userId: "507f1f77bcf86cd799439013"
            });

        assert.equal(response.status, 503);
        assert.equal(response.body.success, false);
    });

    it("should not trust a role supplied in the request body", async () => {

        const response = await request(app)
            .post("/api/seats/release")
            .send({
                ...validBody,
                userId: "507f1f77bcf86cd799439013",
                role: "admin"
            });

        assert.equal(response.status, 503);
        assert.equal(response.body.success, false);
    });

    it("should not allow an unverified bearer token to bypass protection", async () => {

        const response = await request(app)
            .post("/api/seats/hold")
            .set("Authorization", "Bearer fake-token")
            .send(validBody);

        assert.equal(response.status, 503);
        assert.equal(response.body.success, false);
    });

});