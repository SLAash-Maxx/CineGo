
const {
    getValidShowtime
} = require("../services/seatShowtimeService");

const MAX_SHOWTIME_ROOMS = 5;
const MAX_REQUESTS = 30;
const RATE_WINDOW_MS = 10000;
const MAX_PENDING_OPERATIONS = 10;

function normalizeShowtimeId(payload) {

    if (
        !payload ||
        typeof payload !== "object" ||
        Array.isArray(payload) ||
        Object.keys(payload).length !== 1
    ) {
        return null;
    }

    const showtimeId = payload.showtimeId;

    if (
        typeof showtimeId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(showtimeId)
    ) {
        return null;
    }

    return showtimeId.toLowerCase();
}

function getShowtimeRoom(showtimeId) {
    return `showtime:${showtimeId}`;
}

function registerSeatSocket(
    socket,
    {
        validateShowtime = getValidShowtime,
        logger = console,
        maxRooms = MAX_SHOWTIME_ROOMS,
        maxRequests = MAX_REQUESTS,
        rateWindowMs = RATE_WINDOW_MS,
        maxPending = MAX_PENDING_OPERATIONS,
        now = Date.now
    } = {}
) {

    let pending = Promise.resolve();
    let pendingCount = 0;

    const requestTimes = [];

    function rejectRequest(reply, message) {

        return reply({
            success: false,
            message,
            errors: []
        });
    }

    function allowRequest() {

        const currentTime = now();

        while (
            requestTimes.length > 0 &&
            currentTime - requestTimes[0] >= rateWindowMs
        ) {
            requestTimes.shift();
        }

        if (requestTimes.length >= maxRequests) {
            return false;
        }

        requestTimes.push(currentTime);

        return true;
    }

    function enqueue(operation, reply) {

        if (!socket.connected) {
            return;
        }

        if (pendingCount >= maxPending) {

            return rejectRequest(
                reply,
                "Too many pending seat requests"
            );
        }

        pendingCount++;

        pending = pending
            .then(async () => {

                if (!socket.connected) {
                    return;
                }

                await operation();

            })
            .catch((error) => {

                logger.error(
                    "Seat socket operation failed:",
                    error.message
                );

                if (socket.connected) {

                    rejectRequest(
                        reply,
                        "Seat socket operation failed"
                    );
                }

            })
            .finally(() => {
                pendingCount--;
            });
    }

    function handleRequest(payload, callback, action) {

        const reply = typeof callback === "function"
            ? callback
            : () => {};

        if (!socket.connected) {
            return;
        }

        if (!allowRequest()) {

            return rejectRequest(
                reply,
                "Too many seat requests. Please try again later"
            );
        }

        const showtimeId = normalizeShowtimeId(payload);

        if (!showtimeId) {

            return rejectRequest(
                reply,
                "Invalid showtime ID"
            );
        }

        enqueue(async () => {

            const room = getShowtimeRoom(showtimeId);

            if (action === "join") {

                try {

                    const alreadyJoined =
                        socket.rooms.has(room);

                    const joinedRoomCount =
                        [...socket.rooms].filter(
                            name => name.startsWith("showtime:")
                        ).length;

                    if (
                        !alreadyJoined &&
                        joinedRoomCount >= maxRooms
                    ) {

                        return rejectRequest(
                            reply,
                            "Maximum showtime room limit reached"
                        );
                    }

                    const result =
                        await validateShowtime(showtimeId);

                    if (!socket.connected) {
                        return;
                    }

                    if (!result.success) {

                        return rejectRequest(
                            reply,
                            result.message
                        );
                    }

                    await socket.join(room);

                    if (!socket.connected) {
                        return;
                    }

                    return reply({
                        success: true,
                        message: "Showtime room joined successfully",
                        data: { showtimeId }
                    });

                } catch (error) {

                    logger.error(
                        "Showtime room join failed:",
                        error.message
                    );

                    if (socket.connected) {

                        return rejectRequest(
                            reply,
                            "Failed to join showtime room"
                        );
                    }
                }

            } else {

                try {

                    await socket.leave(room);

                    if (!socket.connected) {
                        return;
                    }

                    return reply({
                        success: true,
                        message: "Showtime room left successfully",
                        data: { showtimeId }
                    });

                } catch (error) {

                    logger.error(
                        "Showtime room leave failed:",
                        error.message
                    );

                    if (socket.connected) {

                        return rejectRequest(
                            reply,
                            "Failed to leave showtime room"
                        );
                    }
                }
            }

        }, reply);
    }

    socket.on("showtime:join", (payload, callback) => {

        handleRequest(
            payload,
            callback,
            "join"
        );
    });

    socket.on("showtime:leave", (payload, callback) => {

        handleRequest(
            payload,
            callback,
            "leave"
        );
    });

    socket.once("disconnect", () => {
        requestTimes.length = 0;
    });
}

module.exports = {
    registerSeatSocket,
    getShowtimeRoom,
    normalizeShowtimeId,
    MAX_SHOWTIME_ROOMS,
    MAX_REQUESTS,
    RATE_WINDOW_MS,
    MAX_PENDING_OPERATIONS
};
