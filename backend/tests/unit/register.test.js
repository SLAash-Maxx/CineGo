const request = require("supertest");
const bcrypt = require("bcrypt");
const app = require("../../app");
const User = require("../../models/User");

describe("POST /api/auth/register", () => {
    let expect;
    const originalCreate = User.create;
    const body = { name: "Test", email: "test@example.com", password: "password123" };
    const send = (data) => request(app).post("/api/auth/register").send(data);

    before(async () => { ({ expect } = await import("chai")); });
    afterEach(() => { User.create = originalCreate; });

    it("rejects a short password", async () => {
        const res = await send({ ...body, password: "123" });
        expect(res.status).to.equal(400);
    });

    it("hashes the password and ignores a requested role", async () => {
        let saved;
        User.create = async (data) => { saved = data; return new User(data); };

        const res = await send({ ...body, role: "admin" });

        expect(res.status).to.equal(201);
        expect(await bcrypt.compare(body.password, saved.passwordHash)).to.equal(true);
        expect(res.body.data.user.role).to.equal("customer");
        expect(res.body.data.user).to.not.have.property("passwordHash");
    });
});