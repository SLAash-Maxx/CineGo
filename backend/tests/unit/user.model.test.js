const User = require("../../models/User");

describe("User model", () => {
  it("applies safe defaults and normalises email", async () => {
    const { expect } = await import("chai");
    const user = new User({ name: "Test", email: " A@Example.com ", passwordHash: "x" });

    expect(user.validateSync()).to.equal(undefined);
    expect(user.email).to.equal("a@example.com");
    expect(user.role).to.equal("customer");
    expect(user.status).to.equal("active");
  });
});