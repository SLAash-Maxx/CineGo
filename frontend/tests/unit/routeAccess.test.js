import test from "node:test";
import assert from "node:assert/strict";
import { routeAccess } from "../../src/modules/users/utils/routeAccess.js";

test("waits while the session is loading", () => {
    assert.equal(routeAccess({ loading: true }), "loading");
});

test("sends a logged-out visitor to login", () => {
    assert.equal(routeAccess({ user: null }, "admin"), "login");
});

test("denies a customer on admin routes and allows an admin", () => {
    assert.equal(routeAccess({ user: { role: "customer" } }, "admin"), "denied");
    assert.equal(routeAccess({ user: { role: "admin" } }, "admin"), "allowed");
});