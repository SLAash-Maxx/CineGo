
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

let vite;
let api;
let seatApi;
let originalAdapter;

const showtimeId = "507f1f77bcf86cd799439011";

const seatIds = [
    "507f1f77bcf86cd799439012",
    "507f1f77bcf86cd799439013"
];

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

    const apiModule = await vite.ssrLoadModule(
        "/src/services/api.js"
    );

    api = apiModule.default;

    seatApi = await vite.ssrLoadModule(
        "/src/modules/seats/services/seatApi.js"
    );

    originalAdapter = api.defaults.adapter;
});

after(async () => {
    if (api) {
        api.defaults.adapter = originalAdapter;
    }

    if (vite) {
        await vite.close();
    }
});

function mockResponse(handler) {
    api.defaults.adapter = async (config) => {
        const data = await handler(config);

        return {
            data,
            status: 200,
            statusText: "OK",
            headers: {},
            config
        };
    };
}

test("fetchSeatAvailability sends correct GET request", async () => {
    mockResponse((config) => {
        assert.equal(config.method, "get");

        assert.equal(
            config.url,
            `/api/seats/availability/${showtimeId}`
        );

        return {
            success: true,
            data: [],
            totalSeats: 0,
            availableSeats: 0
        };
    });

    const result =
        await seatApi.fetchSeatAvailability(showtimeId);

    assert.equal(result.success, true);
    assert.equal(result.totalSeats, 0);
});

test("availability preserves complete response metadata", async () => {
    const expected = {
        success: true,
        showtimeId,
        data: [{ _id: seatIds[0] }],
        totalSeats: 1,
        availableSeats: 1,
        bookedSeats: 0,
        heldSeats: 0,
        unavailableSeats: 0
    };

    mockResponse(() => expected);

    const result =
        await seatApi.fetchSeatAvailability(showtimeId);

    assert.deepEqual(result, expected);
});

test("availability forwards cancellation signal", async () => {
    const controller = new AbortController();

    mockResponse((config) => {
        assert.equal(
            config.signal,
            controller.signal
        );

        return { success: true, data: [] };
    });

    await seatApi.fetchSeatAvailability(
        showtimeId,
        { signal: controller.signal }
    );
});

test("availability safely encodes URL parameter", async () => {
    mockResponse((config) => {
        assert.equal(
            config.url,
            "/api/seats/availability/invalid%2Fid"
        );

        return { success: true, data: [] };
    });

    await seatApi.fetchSeatAvailability("invalid/id");
});

test("holdSeats sends correct POST request and payload", async () => {
    mockResponse((config) => {
        assert.equal(config.method, "post");
        assert.equal(config.url, "/api/seats/hold");

        assert.deepEqual(JSON.parse(config.data), {
            showtimeId,
            seatIds
        });

        return {
            success: true,
            data: {
                showtimeId,
                seatIds,
                totalSeats: 2
            }
        };
    });

    const result =
        await seatApi.holdSeats(showtimeId, seatIds);

    assert.equal(result.success, true);
    assert.equal(result.data.totalSeats, 2);
});

test("releaseSeats sends correct POST request and payload", async () => {
    mockResponse((config) => {
        assert.equal(config.method, "post");
        assert.equal(config.url, "/api/seats/release");

        assert.deepEqual(JSON.parse(config.data), {
            showtimeId,
            seatIds
        });

        return {
            success: true,
            data: {
                requestedSeats: 2,
                releasedSeats: 2,
                notReleasedSeats: 0
            }
        };
    });

    const result =
        await seatApi.releaseSeats(showtimeId, seatIds);

    assert.equal(result.data.releasedSeats, 2);
});

test("availability propagates backend errors", async () => {
    api.defaults.adapter = async () => {
        const error = new Error("Showtime not found");

        error.response = {
            status: 404,
            data: {
                success: false,
                message: "Showtime not found"
            }
        };

        throw error;
    };

    await assert.rejects(
        () => seatApi.fetchSeatAvailability(showtimeId),
        (error) => error.response.status === 404
    );
});

test("holdSeats propagates authentication unavailable error", async () => {
    api.defaults.adapter = async () => {
        const error = new Error(
            "Customer authentication is not configured"
        );

        error.response = {
            status: 503,
            data: {
                success: false,
                message: error.message
            }
        };

        throw error;
    };

    await assert.rejects(
        () => seatApi.holdSeats(showtimeId, seatIds),
        (error) => error.response.status === 503
    );
});

test("releaseSeats propagates backend errors", async () => {
    api.defaults.adapter = async () => {
        const error = new Error("Service unavailable");

        error.response = {
            status: 503
        };

        throw error;
    };

    await assert.rejects(
        () => seatApi.releaseSeats(showtimeId, seatIds),
        (error) => error.response.status === 503
    );
});


const hallId = "65f200000000000000000201";

test("fetchSeatsByHall sends correct GET request", async () => {
    mockResponse((config) => {
        assert.equal(config.method, "get");

        assert.equal(
            config.url,
            `/api/seats/hall/${hallId}`
        );

        return {
            success: true,
            data: []
        };
    });

    const result =
        await seatApi.fetchSeatsByHall(hallId);

    assert.equal(result.success, true);
    assert.deepEqual(result.data, []);
});

test("fetchSeatsByHall preserves response metadata", async () => {
    const expected = {
        success: true,
        data: [
            {
                _id: seatIds[0],
                row: "A",
                seatNumber: 1,
                seatType: "standard",
                status: "active"
            }
        ],
        capacity: 1,
        totalSeats: 1,
        unavailableSeats: 0
    };

    mockResponse(() => expected);

    const result =
        await seatApi.fetchSeatsByHall(hallId);

    assert.deepEqual(result, expected);
});

test("fetchSeatsByHall forwards cancellation signal", async () => {
    const controller = new AbortController();

    mockResponse((config) => {
        assert.equal(
            config.signal,
            controller.signal
        );

        return {
            success: true,
            data: []
        };
    });

    await seatApi.fetchSeatsByHall(hallId, {
        signal: controller.signal
    });
});

test("fetchSeatsByHall safely encodes hall ID", async () => {
    mockResponse((config) => {
        assert.equal(
            config.url,
            "/api/seats/hall/invalid%2Fid"
        );

        return {
            success: true,
            data: []
        };
    });

    await seatApi.fetchSeatsByHall("invalid/id");
});

test("fetchSeatsByHall propagates backend errors", async () => {
    api.defaults.adapter = async () => {
        const error = new Error("Hall not found");

        error.response = {
            status: 404,
            data: {
                success: false,
                message: "Hall not found"
            }
        };

        throw error;
    };

    await assert.rejects(
        () => seatApi.fetchSeatsByHall(hallId),
        (error) => error.response.status === 404
    );
});