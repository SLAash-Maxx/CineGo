const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../../app");
const User = require("../../models/User");

describe("/api/users/me", () => {
    let expect, user, token;
    const originalFindById = User.findById;

    before(async () => {
        ({ expect } = await import("chai"));
        process.env.JWT_SECRET = "test-only-secret";
    });
    beforeEach(() => {
        user = new User({ name: "Old", email: "a@example.com", passwordHash: "secret" });
        user.save = async () => user; // no database in unit tests
        User.findById = async () => user;
        token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET);
    });
    afterEach(() => { User.findById = originalFindById; });

    const put = (body) => request(app).put("/api/users/me")
        .set("Authorization", `Bearer ${token}`).send(body);

    it("requires login", async () => {
        const res = await request(app).get("/api/users/me");
        expect(res.status).to.equal(401);
    });

    it("returns the profile without the hash", async () => {
        const res = await request(app).get("/api/users/me").set("Authorization", `Bearer ${token}`);
        expect(res.status).to.equal(200);
        expect(res.body.data.user.email).to.equal("a@example.com");
        expect(res.body.data.user).to.not.have.property("passwordHash");
    });

    it("updates name and phone only", async () => {
        const res = await put({ name: "New", phone: "0771234567", role: "admin", status: "inactive" });
        expect(res.status).to.equal(200);
        expect(res.body.data.user.name).to.equal("New");
        expect(res.body.data.user.role).to.equal("customer");
        expect(res.body.data.user.status).to.equal("active");
    });
});