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

    it("should reject seat holding without authentication", async () => {
        const response = await request(app)
            .post("/api/seats/hold")
            .send(validBody);

        assert.equal(response.status, 401);
        assert.equal(response.body.success, false);
    });

    it("should reject seat release without authentication", async () => {
        const response = await request(app)
            .post("/api/seats/release")
            .send(validBody);

        assert.equal(response.status, 401);
        assert.equal(response.body.success, false);
    });

    it("should not trust a user ID supplied in the request body", async () => {
        const response = await request(app)
            .post("/api/seats/hold")
            .send({
                ...validBody,
                userId: "507f1f77bcf86cd799439013"
            });

        assert.equal(response.status, 401);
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

        assert.equal(response.status, 401);
        assert.equal(response.body.success, false);
    });

    it("should reject an unverified bearer token", async () => {
        const response = await request(app)
            .post("/api/seats/hold")
            .set("Authorization", "Bearer fake-token")
            .send(validBody);

        assert.equal(response.status, 401);
        assert.equal(response.body.success, false);
    });

});
