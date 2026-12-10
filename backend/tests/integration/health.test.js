const request = require("supertest");
const app = require("../../app");

describe("CineGo Health API", function () {
    let expect;

    before(async function () {
        ({ expect } = await import("chai"));
    });

    it("should return HTTP status 200", async function () {
        const response = await request(app)
            .get("/api/health");

        expect(response.status).to.equal(200);
    });

    it("should return success as true", async function () {
        const response = await request(app)
            .get("/api/health");

        expect(response.body.success).to.equal(true);
    });

    it("should return the correct message", async function () {
        const response = await request(app)
            .get("/api/health");

        expect(response.body.message)
            .to.equal("CineGo API is running");
    });
});