const request = require("supertest");
const app = require("../../app");
const User = require("../../models/User");

describe("Invalid input and duplicate email", () => {
    let expect;
    const originalCreate = User.create;
    const body = { name: "Test", email: "test@example.com", password: "password123" };
    const register = (data) => request(app).post("/api/auth/register").send(data);

    before(async () => { ({ expect } = await import("chai")); });
    beforeEach(() => {
        User.create = async (data) => { const user = new User(data); await user.validate(); return user; };
    });
    after(() => { User.create = originalCreate; });

    it("rejects missing fields", async () => {
        expect((await register({})).status).to.equal(400);
    });

    it("rejects a badly formed email", async () => {
        expect((await register({ ...body, email: "not-an-email" })).status).to.equal(400);
    });

    it("rejects a name that is too long", async () => {
        expect((await register({ ...body, name: "a".repeat(81) })).status).to.equal(400);
    });

    it("rejects a query object in place of an email at login", async () => {
        const res = await request(app).post("/api/auth/login")
            .send({ email: { $ne: null }, password: "password123" });
        expect(res.status).to.equal(400);
    });

    it("rejects broken JSON", async () => {
        const res = await request(app).post("/api/auth/register")
            .set("Content-Type", "application/json").send("{bad");
        expect(res.status).to.equal(400);
    });

    it("answers 409 for a duplicate email", async () => {
        User.create = async () => { throw Object.assign(new Error("duplicate"), { code: 11000 }); };
        expect((await register(body)).status).to.equal(409);
    });
});