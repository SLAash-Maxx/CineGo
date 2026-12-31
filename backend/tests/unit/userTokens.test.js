const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../../app");
const User = require("../../models/User");

describe("Tokens and role checks", () => {
    let expect, account;
    const originalFindById = User.findById;
    const id = "507f1f77bcf86cd799439011";
    const sign = (secret = "test-only-secret", options) => jwt.sign({ sub: id }, secret, options);
    const call = (method, path, token) => request(app)[method](path).set("Authorization", `Bearer ${token}`);

    before(async () => {
        ({ expect } = await import("chai"));
        process.env.JWT_SECRET = "test-only-secret";
    });
    beforeEach(() => {
        account = { id, role: "customer", status: "active" };
        User.findById = async () => account;
    });
    after(() => { User.findById = originalFindById; });

    it("rejects expired, wrongly signed and unsigned tokens", async () => {
        const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
        const unsigned = `${encode({ alg: "none" })}.${encode({ sub: id })}.`;

        for (const token of [sign(undefined, { expiresIn: -10 }), sign("wrong-secret"), unsigned]) {
            expect((await call("get", "/api/users/me", token)).status).to.equal(401);
        }
    });

    it("rejects a token for a deleted account", async () => {
        account = null;
        expect((await call("get", "/api/users/me", sign())).status).to.equal(401);
    });

    it("blocks a customer from every admin user route", async () => {
        const routes = [["get", "/api/users"], ["post", "/api/users"], ["get", `/api/users/${id}`],
            ["put", `/api/users/${id}`], ["delete", `/api/users/${id}`]];
        for (const [method, path] of routes) {
            expect((await call(method, path, sign())).status).to.equal(403);
        }
    });
});