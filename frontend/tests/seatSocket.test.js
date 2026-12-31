
import {
    test,
    before,
    after
} from "node:test";

import assert from "node:assert/strict";
import { createServer } from "vite";

let vite;
let subscribeToSeatAvailability;

const SHOWTIME_ID =
    "507f1f77bcf86cd799439011";

const OTHER_SHOWTIME_ID =
    "507f1f77bcf86cd799439012";

before(async () => {
    vite = await createServer({
        server: {
            middlewareMode: true,
            watch: null,
            hmr: false,
            ws: false
        },
        appType: "custom"
    });

    const module = await vite.ssrLoadModule(
        "/src/modules/seats/services/seatSocket.js"
    );

    subscribeToSeatAvailability =
        module.subscribeToSeatAvailability;
});

after(async () => {
    await vite?.close();
});

function flush() {
    return new Promise(
        resolve => setImmediate(resolve)
    );
}

function deferred() {
    let resolve;
    let reject;

    const promise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
    });

    return { promise, resolve, reject };
}

class MockSocket {
    constructor(connected = true) {
        this.connected = connected;
        this.listeners = new Map();
        this.requests = [];
        this.connectCalls = 0;
        this.disconnectCalls = 0;
        this.autoAck = true;
        this.joinError = null;
        this.joinResponse = null;
        this.timeoutValue = null;
    }

    on(event, handler) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, new Set());
        }

        this.listeners.get(event).add(handler);

        return this;
    }

    off(event, handler) {
        this.listeners.get(event)?.delete(handler);

        return this;
    }

    trigger(event, ...args) {
        for (const handler of [
            ...(this.listeners.get(event) || [])
        ]) {
            handler(...args);
        }
    }

    timeout(value) {
        this.timeoutValue = value;
        return this;
    }

    emit(event, payload, callback) {
        this.requests.push({
            event,
            payload,
            callback
        });

        if (!this.autoAck) {
            return this;
        }

        if (
            event === "showtime:join" &&
            this.joinError
        ) {
            callback(this.joinError);
            return this;
        }

        if (
            event === "showtime:join" &&
            this.joinResponse
        ) {
            callback(null, this.joinResponse);
            return this;
        }

        callback(null, {
            success: true,
            data: {
                showtimeId: payload.showtimeId
            }
        });

        return this;
    }

    connect() {
        this.connectCalls++;
        return this;
    }

    disconnect() {
        this.disconnectCalls++;
        this.connected = false;
        this.trigger("disconnect");
        return this;
    }

    simulateConnect() {
        this.connected = true;
        this.trigger("connect");
    }

    simulateDisconnect() {
        this.connected = false;
        this.trigger("disconnect");
    }

    countRequests(event) {
        return this.requests.filter(
            request => request.event === event
        ).length;
    }

    listenerCount(event) {
        return this.listeners.get(event)?.size || 0;
    }
}

function setup(t, options = {}) {
    const socketClient =
        options.socketClient || new MockSocket();

    const availability = [];
    const errors = [];
    const states = [];
    const fetchCalls = [];

    const fetchAvailability =
        options.fetchAvailability ||
        (async (showtimeId, config) => {
            fetchCalls.push({
                showtimeId,
                signal: config.signal
            });

            return {
                success: true,
                showtimeId,
                data: []
            };
        });

    const subscription =
        subscribeToSeatAvailability({
            showtimeId:
                options.showtimeId || SHOWTIME_ID,

            socketClient,
            fetchAvailability,

            onAvailability: response => {
                availability.push(response);
            },

            onError: error => {
                errors.push(error);
            },

            onConnectionChange: state => {
                states.push(state);
            }
        });

    t.after(() => {
        subscription.unsubscribe();
    });

    return {
        socketClient,
        subscription,
        availability,
        errors,
        states,
        fetchCalls
    };
}

test("rejects invalid showtime ID", () => {
    assert.throws(
        () => subscribeToSeatAvailability({
            showtimeId: "invalid",
            onAvailability: () => { }
        }),
        /Invalid showtime ID/
    );
});

test("rejects missing availability callback", () => {
    assert.throws(
        () => subscribeToSeatAvailability({
            showtimeId: SHOWTIME_ID
        }),
        /Availability callback is required/
    );
});

test("normalizes uppercase showtime ID", async t => {
    const context = setup(t, {
        showtimeId: SHOWTIME_ID.toUpperCase()
    });

    await flush();

    assert.equal(
        context.socketClient.requests[0]
            .payload.showtimeId,
        SHOWTIME_ID
    );

    assert.equal(
        context.fetchCalls[0].showtimeId,
        SHOWTIME_ID
    );
});

test("connects when socket is disconnected", async t => {
    const socketClient = new MockSocket(false);

    const context = setup(t, { socketClient });

    await flush();

    assert.equal(socketClient.connectCalls, 1);

    assert.equal(
        socketClient.countRequests("showtime:join"),
        0
    );

    assert.ok(context.states.includes("connecting"));

    assert.equal(context.fetchCalls.length, 1);

    socketClient.simulateConnect();

    await flush();

    assert.equal(
        socketClient.countRequests("showtime:join"),
        1
    );

    assert.ok(context.states.includes("subscribed"));
});

test("joins immediately when already connected", async t => {
    const context = setup(t);

    await flush();

    assert.equal(
        context.socketClient.countRequests(
            "showtime:join"
        ),
        1
    );

    assert.equal(
        context.socketClient.connectCalls,
        0
    );
});

test("refreshes after successful join acknowledgement", async t => {
    const context = setup(t);

    await flush();

    assert.deepEqual(
        context.states,
        ["connected", "subscribed"]
    );

    assert.equal(context.fetchCalls.length, 1);

    assert.equal(context.availability.length, 1);
});

test("handles failed join acknowledgement", async t => {
    const socketClient = new MockSocket();

    socketClient.joinResponse = {
        success: false,
        message: "Showtime is unavailable"
    };

    const context = setup(t, { socketClient });

    await flush();

    assert.ok(
        context.states.includes("subscription_error")
    );

    assert.equal(
        context.errors[0].message,
        "Showtime is unavailable"
    );

    assert.equal(context.fetchCalls.length, 1);
});

test("handles join acknowledgement timeout", async t => {
    const socketClient = new MockSocket();

    socketClient.joinError =
        new Error("operation has timed out");

    const context = setup(t, { socketClient });

    await flush();

    assert.equal(socketClient.timeoutValue, 5000);

    assert.ok(
        context.states.includes("subscription_error")
    );

    assert.match(
        context.errors[0].message,
        /timed out/
    );

    assert.equal(context.fetchCalls.length, 1);
});

for (const reason of [
    "hold",
    "release",
    "expiry",
    "booking-created",
    "booking-confirmed"
]) {
    test(`refreshes availability after ${reason} event`, async t => {
        const context = setup(t);

        await flush();

        context.socketClient.trigger(
            "seats:updated",
            {
                showtimeId: SHOWTIME_ID,
                reason
            }
        );

        await flush();

        assert.equal(context.fetchCalls.length, 2);
        assert.equal(context.availability.length, 2);
    });
}

test("ignores unrelated showtime events", async t => {
    const context = setup(t);

    await flush();

    context.socketClient.trigger(
        "seats:updated",
        {
            showtimeId: OTHER_SHOWTIME_ID,
            reason: "hold"
        }
    );

    await flush();

    assert.equal(context.fetchCalls.length, 1);
});

test("ignores unsupported event reasons", async t => {
    const context = setup(t);

    await flush();

    context.socketClient.trigger(
        "seats:updated",
        {
            showtimeId: SHOWTIME_ID,
            reason: "unknown"
        }
    );

    await flush();

    assert.equal(context.fetchCalls.length, 1);
});

test("ignores malformed update events", async t => {
    const context = setup(t);

    await flush();

    for (const event of [
        null,
        undefined,
        {},
        "invalid",
        { showtimeId: SHOWTIME_ID }
    ]) {
        context.socketClient.trigger(
            "seats:updated",
            event
        );
    }

    await flush();

    assert.equal(context.fetchCalls.length, 1);
});

test("rejoins and refreshes after reconnect", async t => {
    const context = setup(t);

    await flush();

    context.socketClient.simulateDisconnect();
    context.socketClient.simulateConnect();

    await flush();

    assert.equal(
        context.socketClient.countRequests(
            "showtime:join"
        ),
        2
    );

    assert.equal(context.fetchCalls.length, 2);

    assert.equal(
        context.states.at(-1),
        "subscribed"
    );
});

test("reports disconnected state", async t => {
    const context = setup(t);

    await flush();

    context.socketClient.simulateDisconnect();

    assert.equal(
        context.states.at(-1),
        "disconnected"
    );
});

test("reports connection errors", async t => {
    const context = setup(t);

    await flush();

    context.socketClient.trigger(
        "connect_error",
        new Error("Connection failed")
    );

    assert.equal(
        context.states.at(-1),
        "connection_error"
    );

    assert.equal(
        context.errors[0].message,
        "Connection failed"
    );
});

test("cancels overlapping availability requests", async t => {
    const pending = [];
    const signals = [];

    const context = setup(t, {
        fetchAvailability: (id, config) => {
            signals.push(config.signal);

            const request = deferred();
            pending.push(request);

            return request.promise;
        }
    });

    const refreshPromise =
        context.subscription.refresh();

    assert.equal(signals.length, 2);
    assert.equal(signals[0].aborted, true);
    assert.equal(signals[1].aborted, false);

    pending[1].resolve({ version: 2 });
    pending[0].resolve({ version: 1 });

    await refreshPromise;
    await flush();

    assert.deepEqual(
        context.availability,
        [{ version: 2 }]
    );
});

test("ignores stale availability responses", async t => {
    const pending = [];

    const context = setup(t, {
        fetchAvailability: () => {
            const request = deferred();
            pending.push(request);

            return request.promise;
        }
    });

    const refreshPromise =
        context.subscription.refresh();

    pending[1].resolve({ version: "new" });

    await refreshPromise;

    pending[0].resolve({ version: "old" });

    await flush();

    assert.deepEqual(
        context.availability,
        [{ version: "new" }]
    );
});

test("reports availability API errors", async t => {
    const context = setup(t, {
        fetchAvailability: async () => {
            throw new Error("Availability API failed");
        }
    });

    await flush();

    assert.equal(context.availability.length, 0);

    assert.equal(
        context.errors[0].message,
        "Availability API failed"
    );
});

test("leaves showtime room during cleanup", async t => {
    const context = setup(t);

    await flush();

    context.subscription.unsubscribe();

    assert.equal(
        context.socketClient.countRequests(
            "showtime:leave"
        ),
        1
    );

    assert.deepEqual(
        context.socketClient.requests.at(-1).payload,
        { showtimeId: SHOWTIME_ID }
    );
});

test("removes only registered seat listeners", async t => {
    const socketClient = new MockSocket();

    const externalListener = () => { };

    socketClient.on(
        "seats:updated",
        externalListener
    );

    const context = setup(t, { socketClient });

    await flush();

    context.subscription.unsubscribe();

    assert.equal(
        socketClient.listenerCount("connect"),
        0
    );

    assert.equal(
        socketClient.listenerCount("disconnect"),
        0
    );

    assert.equal(
        socketClient.listenerCount("connect_error"),
        0
    );

    assert.equal(
        socketClient.listenerCount("seats:updated"),
        1
    );
});

test("ignores availability responses after cleanup", async t => {
    const request = deferred();

    const context = setup(t, {
        fetchAvailability: () => request.promise
    });

    context.subscription.unsubscribe();

    request.resolve({
        success: true,
        data: []
    });

    await flush();

    assert.equal(context.availability.length, 0);
});

test("preserves shared socket connection during cleanup", async t => {
    const context = setup(t);

    await flush();

    context.subscription.unsubscribe();

    assert.equal(
        context.socketClient.disconnectCalls,
        0
    );

    assert.equal(
        context.socketClient.connected,
        true
    );
});

test("supports repeated cleanup safely", async t => {
    const context = setup(t);

    await flush();

    context.subscription.unsubscribe();
    context.subscription.unsubscribe();

    assert.equal(
        context.socketClient.countRequests(
            "showtime:leave"
        ),
        1
    );
});

test("attempts room cleanup after join timeout", async t => {
    const socketClient = new MockSocket();

    socketClient.joinError =
        new Error("operation has timed out");

    const context = setup(t, { socketClient });

    await flush();

    context.subscription.unsubscribe();

    assert.equal(
        socketClient.countRequests("showtime:leave"),
        1
    );
});

test("ignores delayed join acknowledgement after cleanup", async t => {
    const socketClient = new MockSocket();

    socketClient.autoAck = false;

    const context = setup(t, { socketClient });

    const joinRequest = socketClient.requests[0];

    context.subscription.unsubscribe();

    joinRequest.callback(null, {
        success: true,
        data: {
            showtimeId: SHOWTIME_ID
        }
    });

    await flush();

    assert.equal(context.fetchCalls.length, 0);

    assert.equal(
        context.states.includes("subscribed"),
        false
    );

    assert.equal(
        socketClient.countRequests("showtime:leave"),
        1
    );
});

test("rejects mismatched join acknowledgement", async t => {
    const socketClient = new MockSocket();

    socketClient.joinResponse = {
        success: true,
        data: {
            showtimeId: OTHER_SHOWTIME_ID
        }
    };

    const context = setup(t, { socketClient });

    await flush();

    assert.ok(
        context.states.includes("subscription_error")
    );

    assert.equal(context.errors.length, 1);

    assert.equal(
        context.states.includes("subscribed"),
        false
    );
});

test("ignores previous connection acknowledgement", async t => {
    const socketClient = new MockSocket();

    socketClient.autoAck = false;

    const context = setup(t, { socketClient });

    const oldJoin = socketClient.requests[0];

    socketClient.simulateDisconnect();
    socketClient.simulateConnect();

    const newJoin = socketClient.requests[1];

    oldJoin.callback(null, {
        success: true,
        data: {
            showtimeId: SHOWTIME_ID
        }
    });

    await flush();

    assert.equal(context.fetchCalls.length, 0);

    newJoin.callback(null, {
        success: true,
        data: {
            showtimeId: SHOWTIME_ID
        }
    });

    await flush();

    assert.equal(context.fetchCalls.length, 1);

    assert.equal(
        context.states.at(-1),
        "subscribed"
    );
});

test("cancels pending refresh on disconnect", async t => {
    const request = deferred();

    let signal;

    const context = setup(t, {
        fetchAvailability: (id, config) => {
            signal = config.signal;
            return request.promise;
        }
    });

    context.socketClient.simulateDisconnect();

    assert.equal(signal.aborted, true);

    request.resolve({ success: true });

    await flush();

    assert.equal(context.availability.length, 0);
});

test("ignores booking updates from other showtimes", async t => {

    const context = setup(t);

    await flush();

    for (const reason of [
        "booking-created",
        "booking-confirmed"
    ]) {

        context.socketClient.trigger(
            "seats:updated",
            {
                showtimeId: OTHER_SHOWTIME_ID,
                reason
            }
        );
    }

    await flush();

    assert.equal(context.fetchCalls.length, 1);
    assert.equal(context.availability.length, 1);
});

test("handles rapid booking updates without stale availability", async t => {

    const pending = [];
    const signals = [];

    const context = setup(t, {

        fetchAvailability: (id, config) => {

            signals.push(config.signal);

            const request = deferred();

            pending.push(request);

            return request.promise;
        }
    });

    await flush();

    context.socketClient.trigger(
        "seats:updated",
        {
            showtimeId: SHOWTIME_ID,
            reason: "booking-created"
        }
    );

    context.socketClient.trigger(
        "seats:updated",
        {
            showtimeId: SHOWTIME_ID,
            reason: "booking-confirmed"
        }
    );

    assert.equal(pending.length, 3);

    assert.equal(signals[0].aborted, true);
    assert.equal(signals[1].aborted, true);
    assert.equal(signals[2].aborted, false);

    pending[2].resolve({ version: "confirmed" });
    pending[1].resolve({ version: "created" });
    pending[0].resolve({ version: "initial" });

    await flush();

    assert.deepEqual(
        context.availability,
        [{ version: "confirmed" }]
    );
});
test("seat join recovery after timeout", async t => {
    t.mock.timers.enable({ apis: ["setTimeout"] });

    const socketClient = new MockSocket();

    socketClient.joinError = new Error("timeout");

    const ctx = setup(t, { socketClient });

    socketClient.joinError = null;

    t.mock.timers.tick(1000);

    await flush();

    assert.equal(ctx.states.at(-1), "subscribed");
    assert.equal(ctx.fetchCalls.length, 2);

    assert.equal(
        socketClient.countRequests("showtime:join"),
        2
    );
});

test("seat join recovery stops after three retries", t => {
    t.mock.timers.enable({ apis: ["setTimeout"] });

    const socketClient = new MockSocket();

    socketClient.joinError = new Error("timeout");

    setup(t, { socketClient });

    for (const ms of [1000, 2000, 4000, 60000]) {
        t.mock.timers.tick(ms);
    }

    assert.equal(
        socketClient.countRequests("showtime:join"),
        4
    );
});

test("seat join recovery respects server rejection", t => {
    t.mock.timers.enable({ apis: ["setTimeout"] });

    const socketClient = new MockSocket();

    socketClient.joinResponse = {
        success: false
    };

    setup(t, { socketClient });

    t.mock.timers.tick(60000);

    assert.equal(
        socketClient.countRequests("showtime:join"),
        1
    );
});

test("seat join recovery cancels old timers on reconnect and cleanup", t => {
    t.mock.timers.enable({ apis: ["setTimeout"] });

    const socketClient = new MockSocket();

    socketClient.joinError = new Error("timeout");

    const ctx = setup(t, { socketClient });

    socketClient.simulateDisconnect();

    assert.equal(
        socketClient.countRequests("showtime:join"),
        1
    );

    socketClient.simulateConnect();

    t.mock.timers.tick(1000);

    assert.equal(
        socketClient.countRequests("showtime:join"),
        3
    );

    ctx.subscription.unsubscribe();

    t.mock.timers.tick(60000);

    assert.equal(
        socketClient.countRequests("showtime:join"),
        3
    );
});
