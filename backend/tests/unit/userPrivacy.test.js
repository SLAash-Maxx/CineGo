const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../../app");
const User = require("../../models/User");

describe("Profile ownership and password redaction", () => {
    let expect, user, asked;
    const originalFindById = User.findById;

    before(async () => {
        ({ expect } = await import("chai"));
        process.env.JWT_SECRET = "test-only-secret";
    });
    beforeEach(() => {
        user = new User({ name: "Owner", email: "owner@example.com", passwordHash: "secret-hash" });
        user.save = async () => user;
        asked = [];
        User.findById = async (id) => { asked.push(String(id)); return user; };
    });
    after(() => { User.findById = originalFindById; });

    const auth = (req) => req.set("Authorization",
        `Bearer ${jwt.sign({ sub: user.id }, process.env.JWT_SECRET)}`);

    it("only ever loads the token owner, whatever the body says", async () => {
        const res = await auth(request(app).put("/api/users/me"))
            .send({ _id: "507f1f77bcf86cd799439099", email: "other@example.com", name: "New" });

        expect(res.status).to.equal(200);
        expect(asked.every((id) => id === user.id)).to.equal(true);
        expect(res.body.data.user.email).to.equal("owner@example.com");
    });

    it("never sends the password hash", async () => {
        const res = await auth(request(app).get("/api/users/me"));
        expect(JSON.stringify(res.body)).to.not.include("secret-hash");
        expect(res.body.data.user).to.not.have.property("passwordHash");
    });
});