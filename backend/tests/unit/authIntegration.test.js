const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../../app");
const User = require("../../models/User");

describe("Shared auth across modules", () => {
    let expect;
    const originalFindById = User.findById;
    const id = "507f1f77bcf86cd799439011";

    before(async () => {
        ({ expect } = await import("chai"));
        process.env.JWT_SECRET = "test-only-secret";
        User.findById = async () => ({ id, role: "customer", status: "active" });
    });
    after(() => { User.findById = originalFindById; });

    it("requires login for seat holds and bookings", async () => {
        for (const path of ["/api/seats/hold", "/api/seats/release", "/api/bookings"]) {
            expect((await request(app).post(path).send({})).status).to.equal(401);
        }
    });

    it("rejects a token signed with the old fallback secret", async () => {
        const forged = jwt.sign({ role: "admin" }, "cinego-dev-secret");
        const res = await request(app).post("/api/movies").set("Authorization", `Bearer ${forged}`).send({});
        expect(res.status).to.equal(401);
    });

    it("blocks customers from movie and showtime writes", async () => {
        const token = jwt.sign({ sub: id }, process.env.JWT_SECRET);
        for (const path of ["/api/movies", "/api/showtimes"]) {
            const res = await request(app).post(path).set("Authorization", `Bearer ${token}`).send({});
            expect(res.status).to.equal(403);
        }
    });
});