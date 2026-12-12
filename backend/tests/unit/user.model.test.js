const User = require("../../models/User");

describe("User model", () => {
    let expect;
    const data = { name: "Test", email: " A@Example.com ", passwordHash: "secret" };

    before(async () => {
        ({ expect } = await import("chai"));
    });

    it("applies safe defaults and normalises email", () => {
        const user = new User(data);
        expect(user.validateSync()).to.equal(undefined);
        expect(user.email).to.equal("a@example.com");
        expect(user.role).to.equal("customer");
        expect(user.status).to.equal("active");
    });

    it("rejects an unknown role", () => {
        const error = new User({ ...data, role: "manager" }).validateSync();
        expect(error.errors).to.have.property("role");
    });

    it("hides the password hash in JSON", () => {
        expect(new User(data).toJSON()).to.not.have.property("passwordHash");
    });
});