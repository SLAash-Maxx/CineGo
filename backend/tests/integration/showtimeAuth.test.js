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

    it("rejects admin list, update, and cancel routes without a bearer token", async function () {
        const adminList = await request(app).get("/api/showtimes?admin=true");
        expect(adminList.status).to.equal(401);

        const updateRes = await request(app)
            .put("/api/showtimes/507f1f77bcf86cd799439011")
            .send({ ticketPrice: 1600 });
        expect(updateRes.status).to.equal(401);

        const deleteRes = await request(app)
            .delete("/api/showtimes/507f1f77bcf86cd799439011");
        expect(deleteRes.status).to.equal(401);
    });

    it("rejects invalid path IDs and impossible calendar dates on public routes", async function () {
        const badId = await request(app).get("/api/showtimes/abcdefghijkl");
        expect(badId.status).to.equal(400);

        const badMovieId = await request(app).get("/api/showtimes/movie/abcdefghijkl");
        expect(badMovieId.status).to.equal(400);

        const badHallId = await request(app).get("/api/showtimes/hall/abcdefghijkl");
        expect(badHallId.status).to.equal(400);

        const badDate = await request(app).get("/api/showtimes?date=2030-02-30");
        expect(badDate.status).to.equal(400);
    });
});
