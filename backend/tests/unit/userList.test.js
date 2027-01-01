const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../../app");
const User = require("../../models/User");

describe("GET /api/users (admin list and search)", () => {
    let expect, account, filter, paging;
    const originals = {
        findById: User.findById,
        find: User.find,
        countDocuments: User.countDocuments
    };
    const listed = new User({ name: "Nimal", email: "nimal@example.com", passwordHash: "secret" });

    before(async () => {
        ({ expect } = await import("chai"));
        process.env.JWT_SECRET = "test-only-secret";
    });

    beforeEach(() => {
        account = { id: "507f1f77bcf86cd799439011", role: "admin", status: "active" };
        filter = undefined;
        paging = {};
        User.findById = async () => account;
        User.countDocuments = async () => 11;
        User.find = (query) => {
            filter = query;
            const chain = {
                sort: () => chain,
                skip: (value) => { paging.skip = value; return chain; },
                limit: async (value) => { paging.limit = value; return [listed]; }
            };
            return chain;
        };
    });

    after(() => Object.assign(User, originals));

    const get = (query = "") => request(app).get(`/api/users${query}`)
        .set("Authorization", `Bearer ${jwt.sign({ sub: account.id }, process.env.JWT_SECRET)}`);

    it("rejects a visitor without a token", async () => {
        const res = await request(app).get("/api/users");
        expect(res.status).to.equal(401);
    });

    it("rejects a customer", async () => {
        account.role = "customer";
        const res = await get();
        expect(res.status).to.equal(403);
        expect(filter).to.equal(undefined);
    });

    it("returns a page of users without password hashes", async () => {
        const res = await get("?page=2");

        expect(res.status).to.equal(200);
        expect(res.body.data.users[0]).to.not.have.property("passwordHash");
        expect(res.body.data).to.include({ page: 2, pages: 2, total: 11 });
        expect(paging).to.deep.equal({ skip: 10, limit: 10 });
    });

    it("searches name and email, treating the text literally", async () => {
        await get("?q=a.b%2B(");

        const [byName, byEmail] = filter.$or;
        expect(byName.name.test("xx A.B+( xx")).to.equal(true);
        expect(byName.name.test("aXb")).to.equal(false);
        expect(byEmail).to.have.property("email");
    });

    it("applies only known role and status filters", async () => {
        await get("?role=admin&status=inactive");
        expect(filter).to.deep.equal({ role: "admin", status: "inactive" });

        await get("?role=owner&status[$ne]=active");
        expect(filter).to.deep.equal({});
    });
});
