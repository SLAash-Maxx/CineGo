const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../../app");
const User = require("../../models/User");


describe("Auth flow (real MongoDB)", function () {
    let expect;
    const account = { name: "Flow Tester", email: "flow@example.com", password: "password123" };

    before(async function () {
        if (!process.env.MONGO_TEST_URI) return this.skip();
        ({ expect } = await import("chai"));
        process.env.JWT_SECRET = "test-only-secret";
        await mongoose.connect(process.env.MONGO_TEST_URI);
        await User.deleteMany({});
        await User.init(); 
    });
    after(async () => {
        if (mongoose.connection.readyState === 0) return;
        await User.deleteMany({});
        await mongoose.disconnect();
    });

    it("registers, rejects a duplicate email, logs in and reads the profile", async () => {
        const created = await request(app).post("/api/auth/register").send(account);
        expect(created.status).to.equal(201);

        const duplicate = await request(app).post("/api/auth/register")
            .send({ ...account, email: "FLOW@example.com" });
        expect(duplicate.status).to.equal(409);

        const login = await request(app).post("/api/auth/login")
            .send({ email: account.email, password: account.password });
        expect(login.status).to.equal(200);

        const me = await request(app).get("/api/users/me")
            .set("Authorization", `Bearer ${login.body.data.token}`);
        expect(me.status).to.equal(200);
        expect(me.body.data.user.email).to.equal(account.email);
    });

    it("rejects a deactivated account at login and for an existing token", async () => {
        const login = await request(app).post("/api/auth/login")
            .send({ email: account.email, password: account.password });
        await User.updateOne({ email: account.email }, { status: "inactive" });

        const again = await request(app).post("/api/auth/login")
            .send({ email: account.email, password: account.password });
        const me = await request(app).get("/api/users/me")
            .set("Authorization", `Bearer ${login.body.data.token}`);

        expect(again.status).to.equal(401);
        expect(me.status).to.equal(401);
    });
});