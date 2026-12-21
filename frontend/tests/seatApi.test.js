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

test("fetchSeatById sends correct GET request", async () => {
    const expected = {
        success: true,
        data: { _id: seatIds[0] }
    };

    mockResponse((config) => {
        assert.equal(config.method, "get");

        assert.equal(
            config.url,
            `/api/seats/${seatIds[0]}`
        );

        return expected;
    });

    const result =
        await seatApi.fetchSeatById(seatIds[0]);

    assert.deepEqual(result, expected);
});

test("fetchSeatById forwards cancellation signal", async () => {
    const controller = new AbortController();

    mockResponse((config) => {
        assert.equal(
            config.signal,
            controller.signal
        );

        return { success: true, data: {} };
    });

    await seatApi.fetchSeatById(seatIds[0], {
        signal: controller.signal
    });
});

test("fetchSeatById safely encodes seat ID", async () => {
    mockResponse((config) => {
        assert.equal(
            config.url,
            "/api/seats/invalid%2Fid"
        );

        return { success: true, data: {} };
    });

    await seatApi.fetchSeatById("invalid/id");
});

test("createSeat sends correct POST request and payload", async () => {
    const seat = {
        hallId,
        row: "A",
        seatNumber: 1,
        seatType: "standard",
        status: "active"
    };

    mockResponse((config) => {
        assert.equal(config.method, "post");
        assert.equal(config.url, "/api/seats");

        assert.deepEqual(
            JSON.parse(config.data),
            seat
        );

        return {
            success: true,
            data: { ...seat, _id: seatIds[0] }
        };
    });

    const result = await seatApi.createSeat(seat);

    assert.equal(result.success, true);
    assert.equal(result.data._id, seatIds[0]);
});

test("createSeat excludes temporary IDs and extra fields", async () => {
    mockResponse((config) => {
        const payload = JSON.parse(config.data);

        assert.deepEqual(payload, {
            hallId,
            row: "B",
            seatNumber: 2,
            seatType: "premium",
            status: "active"
        });

        return { success: true };
    });

    await seatApi.createSeat({
        _id: "draft-B2",
        hallId,
        row: "B",
        seatNumber: 2,
        seatType: "premium",
        status: "active",
        temporary: true
    });
});

test("updateSeat sends correct PUT request and payload", async () => {
    mockResponse((config) => {
        assert.equal(config.method, "put");

        assert.equal(
            config.url,
            `/api/seats/${seatIds[0]}`
        );

        assert.deepEqual(
            JSON.parse(config.data),
            {
                seatType: "premium",
                status: "unavailable"
            }
        );

        return { success: true };
    });

    const result = await seatApi.updateSeat(
        seatIds[0],
        {
            seatType: "premium",
            status: "unavailable"
        }
    );

    assert.equal(result.success, true);
});

test("updateSeat excludes immutable seat fields", async () => {
    mockResponse((config) => {
        assert.deepEqual(
            JSON.parse(config.data),
            {
                seatType: "standard",
                status: "active"
            }
        );

        return { success: true };
    });

    await seatApi.updateSeat(seatIds[0], {
        hallId,
        row: "Z",
        seatNumber: 99,
        seatType: "standard",
        status: "active"
    });
});

test("updateSeat safely encodes seat ID", async () => {
    mockResponse((config) => {
        assert.equal(
            config.url,
            "/api/seats/invalid%2Fid"
        );

        return { success: true };
    });

    await seatApi.updateSeat("invalid/id", {
        status: "active"
    });
});

test("deleteSeat sends correct DELETE request", async () => {
    mockResponse((config) => {
        assert.equal(config.method, "delete");

        assert.equal(
            config.url,
            `/api/seats/${seatIds[0]}`
        );

        return {
            success: true,
            data: { id: seatIds[0] }
        };
    });

    const result =
        await seatApi.deleteSeat(seatIds[0]);

    assert.equal(result.success, true);
    assert.equal(result.data.id, seatIds[0]);
});

test("deleteSeat safely encodes seat ID", async () => {
    mockResponse((config) => {
        assert.equal(
            config.url,
            "/api/seats/invalid%2Fid"
        );

        return { success: true };
    });

    await seatApi.deleteSeat("invalid/id");
});

test("createSeat propagates duplicate seat conflict", async () => {
    api.defaults.adapter = async () => {
        const error = new Error(
            "Seat already exists in this hall"
        );

        error.response = {
            status: 409,
            data: {
                success: false,
                message: error.message
            }
        };

        throw error;
    };

    await assert.rejects(
        () => seatApi.createSeat({
            hallId,
            row: "A",
            seatNumber: 1,
            seatType: "standard",
            status: "active"
        }),
        (error) => error.response.status === 409
    );
});

test("updateSeat propagates missing seat error", async () => {
    api.defaults.adapter = async () => {
        const error = new Error("Seat not found");

        error.response = {
            status: 404
        };

        throw error;
    };

    await assert.rejects(
        () => seatApi.updateSeat(seatIds[0], {
            status: "active"
        }),
        (error) => error.response.status === 404
    );
});

test("deleteSeat propagates reservation conflict", async () => {
    api.defaults.adapter = async () => {
        const error = new Error(
            "Seat has existing reservations"
        );

        error.response = {
            status: 409,
            data: {
                success: false,
                message: error.message
            }
        };

        throw error;
    };

    await assert.rejects(
        () => seatApi.deleteSeat(seatIds[0]),
        (error) => error.response.status === 409
    );
});

test("admin seat APIs propagate authentication unavailable errors", async () => {
    api.defaults.adapter = async () => {
        const error = new Error(
            "Admin authentication is not configured"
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

    const operations = [
        () => seatApi.fetchSeatById(seatIds[0]),

        () => seatApi.createSeat({
            hallId,
            row: "A",
            seatNumber: 1,
            seatType: "standard",
            status: "active"
        }),

        () => seatApi.updateSeat(seatIds[0], {
            status: "active"
        }),

        () => seatApi.deleteSeat(seatIds[0])
    ];

    for (const operation of operations) {
        await assert.rejects(
            operation,
            (error) => error.response.status === 503
        );
    }
});