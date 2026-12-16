const jwt = require("jsonwebtoken");
const User = require("../../models/User");
const { requireAuth, requireRole } = require("../../middleware/auth");

const makeRes = () => {
    const res = { statusCode: null, body: null };
    res.status = (code) => { res.statusCode = code; return res; };
    res.json = (body) => { res.body = body; return res; };
    return res;
};
const run = async (token) => {
    const req = { headers: token ? { authorization: `Bearer ${token}` } : {} };
    const res = makeRes();
    let nextCalled = false;
    await requireAuth(req, res, () => { nextCalled = true; });
    return { req, res, nextCalled };
};

describe("auth middleware", () => {
    let expect;
    const originalFindById = User.findById;
    const id = "507f1f77bcf86cd799439011";
    const sign = (options) => jwt.sign({ sub: id }, process.env.JWT_SECRET, options);

    before(async () => {
        ({ expect } = await import("chai"));
        process.env.JWT_SECRET = "test-only-secret";
    });
    afterEach(() => { User.findById = originalFindById; });

    it("rejects a missing token", async () => {
        const { res, nextCalled } = await run();
        expect(res.statusCode).to.equal(401);
        expect(nextCalled).to.equal(false);
    });

    it("rejects an expired token", async () => {
        const { res } = await run(sign({ expiresIn: -10 }));
        expect(res.statusCode).to.equal(401);
    });

    it("rejects an inactive account", async () => {
        User.findById = async () => ({ id, role: "customer", status: "inactive" });
        const { res } = await run(sign());
        expect(res.statusCode).to.equal(401);
    });

    it("sets req.user from a valid token", async () => {
        User.findById = async () => ({ id, role: "customer", status: "active" });
        const { req, nextCalled } = await run(sign());
        expect(nextCalled).to.equal(true);
        expect(req.user).to.deep.equal({ id, role: "customer" });
    });

    it("blocks a customer but allows an admin", () => {
        const guard = requireRole("admin");

        const blocked = makeRes();
        guard({ user: { role: "customer" } }, blocked, () => {});
        expect(blocked.statusCode).to.equal(403);

        let allowed = false;
        guard({ user: { role: "admin" } }, makeRes(), () => { allowed = true; });
        expect(allowed).to.equal(true);
    });
});