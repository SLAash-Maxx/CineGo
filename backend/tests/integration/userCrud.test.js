const request = require("supertest");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const app = require("../../app");
const User = require("../../models/User");

describe("Admin user CRUD (real MongoDB)", function () {
    let expect, admin, token, id;
    const auth = (req) => req.set("Authorization", `Bearer ${token}`);
    const account = { name: "Crud User", email: "crud@example.com", password: "password123" };

    before(async function () {
        if (!process.env.MONGO_TEST_URI) return this.skip();
        ({ expect } = await import("chai"));
        process.env.JWT_SECRET = "test-only-secret";
        await mongoose.connect(process.env.MONGO_TEST_URI);
        await User.deleteMany({});
        await User.init();
        admin = await User.create({ name: "Admin", email: "admin@example.com", passwordHash: "x", role: "admin" });
        token = jwt.sign({ sub: admin.id }, process.env.JWT_SECRET);
    });
    after(async () => {
        if (mongoose.connection.readyState === 0) return;
        await User.deleteMany({});
        await mongoose.disconnect();
    });

    it("creates a user who can log in", async () => {
        const res = await auth(request(app).post("/api/users")).send(account);
        expect(res.status).to.equal(201);
        expect(res.body.data.user).to.not.have.property("passwordHash");
        id = res.body.data.user._id;

        const login = await request(app).post("/api/auth/login")
            .send({ email: account.email, password: account.password });
        expect(login.status).to.equal(200);
    });

    it("rejects a duplicate email", async () => {
        const res = await auth(request(app).post("/api/users")).send(account);
        expect(res.status).to.equal(409);
    });

    it("reads, edits and deactivates the user", async () => {
        expect((await auth(request(app).get(`/api/users/${id}`))).status).to.equal(200);

        const edited = await auth(request(app).put(`/api/users/${id}`)).send({ name: "Renamed" });
        expect(edited.body.data.user.name).to.equal("Renamed");

        const removed = await auth(request(app).delete(`/api/users/${id}`));
        expect(removed.body.data.user.status).to.equal("inactive");
        expect(await User.countDocuments()).to.equal(2);
    });

    it("stops an admin locking themselves out", async () => {
        const demote = await auth(request(app).put(`/api/users/${admin.id}`)).send({ role: "customer" });
        const remove = await auth(request(app).delete(`/api/users/${admin.id}`));
        expect(demote.status).to.equal(409);
        expect(remove.status).to.equal(409);
    });

    it("returns 404 for an unknown or malformed id", async () => {
        expect((await auth(request(app).get("/api/users/abc"))).status).to.equal(404);
    });
});