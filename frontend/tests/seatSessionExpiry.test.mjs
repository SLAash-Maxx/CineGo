import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { watchSessionExpiry } from "../src/services/watchSessionExpiry.js";

function setup(t, listening = true) {
    t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1000 });
    let stop;
    t.after(() => stop?.());
    for (const key of ["document", "window"]) {
        const previous = Object.getOwnPropertyDescriptor(globalThis, key);
        Object.defineProperty(globalThis, key, { configurable: true, value: new EventTarget() });
        t.after(() => {
            if (previous) Object.defineProperty(globalThis, key, previous);
            else delete globalThis[key];
        });
    }
    const token = "a." + btoa(JSON.stringify({ exp: 3 })) + ".b";
    const socket = new EventEmitter();
    socket.auth = { token };
    socket.hasListeners = name => socket.listenerCount(name) > 0;
    if (listening) socket.on("seats:updated", () => {});
    const calls = [];
    socket.connect = () => calls.push("guest");
    stop = watchSessionExpiry(socket, token, () => {
        socket.auth = {};
        calls.push("logout");
    });
    return { socket, calls, stop };
}

test("expiry clears an inactive session and resumes public seat updates once", t => {
    const { socket, calls } = setup(t);
    t.mock.timers.tick(1999);
    assert.deepEqual(calls, []);
    t.mock.timers.tick(1);
    window.dispatchEvent(new Event("focus"));
    assert.deepEqual(calls, ["logout", "guest"]);
    assert.equal(socket.listenerCount("connect_error"), 0);
});

test("a replacement token survives an old timer", t => {
    const { socket, calls } = setup(t);
    socket.auth.token = "new-session";
    t.mock.timers.tick(3000);
    assert.deepEqual(calls, []);
});

test("cleanup cancels the timer and server error handler", t => {
    const { stop, socket, calls } = setup(t);
    stop();
    socket.emit("connect_error", { data: { code: "AUTH_EXPIRED" } });
    t.mock.timers.tick(3000);
    assert.deepEqual(calls, []);
});

test("expiry without a seat subscriber does not open an idle socket", t => {
    const { socket, calls } = setup(t, false);
    socket.emit("connect_error", new Error("offline"));
    assert.deepEqual(calls, []);
    socket.emit("connect_error", { data: { code: "AUTH_EXPIRED" } });
    assert.deepEqual(calls, ["logout"]);
});
