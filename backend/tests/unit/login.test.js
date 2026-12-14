const request = require("supertest");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const app = require("../../app");
const User = require("../../models/User");

describe("POST /api/auth/login", () => {
    let expect, user;
    const originalFindOne = User.findOne;
    const login = (password) => request(app).post("/api/auth/login")
        .send({ email: "test@example.com", password });

    before(async () => {
        ({ expect } = await import("chai"));
        process.env.JWT_SECRET = "test-only-secret";
        const passwordHash = await bcrypt.hash("password123", 10);
        user = new User({ name: "Test", email: "test@example.com", passwordHash });
        User.findOne = () => ({ select: async () => user });
    });
    after(() => { User.findOne = originalFindOne; });

    it("returns a token for the right password", async () => {
        const res = await login("password123");
        expect(res.status).to.equal(200);
        const payload = jwt.verify(res.body.data.token, "test-only-secret");
        expect(payload.sub).to.equal(user.id);
        expect(res.body.data.user).to.not.have.property("passwordHash");
    });

    it("rejects a wrong password", async () => {
        const res = await login("wrong-password");
        expect(res.status).to.equal(401);
    });
});