const request = require("supertest");
const app = require("../../app");

describe("Showtime admin API access", function () {
    it("rejects creating a showtime without a bearer token", async function () {
        const response = await request(app)
            .post("/api/showtimes")
            .send({});
        if (response.status !== 401) {
            throw new Error(`Expected 401, received ${response.status}`);
        }
        if (response.body.success !== false) {
            throw new Error("Expected standard error response.");
        }
    });
});
