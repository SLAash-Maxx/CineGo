const request = require("supertest");
const app = require("../../app");

describe("Showtime API access and query validation", function () {
    let expect;

    before(async function () {
        ({ expect } = await import("chai"));
    });

    it("rejects creating a showtime without a bearer token", async function () {
        const response = await request(app)
            .post("/api/showtimes")
            .send({});
        expect(response.status).to.equal(401);
        expect(response.body.success).to.equal(false);
    });

    it("rejects bulk creating showtimes without a bearer token", async function () {
        const response = await request(app)
            .post("/api/showtimes/bulk")
            .send({});
        expect(response.status).to.equal(401);
        expect(response.body.success).to.equal(false);
    });

    it("rejects accessing admin showtime stats without a bearer token", async function () {
        const response = await request(app).get("/api/showtimes/stats");
        expect(response.status).to.equal(401);
        expect(response.body.success).to.equal(false);
    });

    it("rejects syncing completed showtimes without a bearer token", async function () {
        const response = await request(app).post("/api/showtimes/sync-completed");
        expect(response.status).to.equal(401);
        expect(response.body.success).to.equal(false);
    });

    it("rejects completing a showtime without a bearer token", async function () {
        const response = await request(app)
            .patch("/api/showtimes/507f1f77bcf86cd799439011/complete");
        expect(response.status).to.equal(401);
        expect(response.body.success).to.equal(false);
    });

    it("rejects non-scheduled status filters on public showtime queries", async function () {
        const response = await request(app).get("/api/showtimes?status=cancelled");
        expect(response.status).to.equal(400);
        expect(response.body.success).to.equal(false);
    });

    it("rejects invalid sort, price range, and cinemaId query parameters", async function () {
        const badSort = await request(app).get("/api/showtimes?sort=invalidField");
        expect(badSort.status).to.equal(400);

        const badPriceRange = await request(app).get("/api/showtimes?minPrice=2000&maxPrice=1000");
        expect(badPriceRange.status).to.equal(400);

        const badCinema = await request(app).get("/api/showtimes?cinemaId=not-an-id");
        expect(badCinema.status).to.equal(400);
    });
});
