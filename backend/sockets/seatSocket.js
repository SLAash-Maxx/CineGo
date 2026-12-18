
const {
    getValidShowtime
} = require("../services/seatShowtimeService");

function normalizeShowtimeId(payload) {

    const showtimeId = payload?.showtimeId;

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
        logger = console
    } = {}
) {

    let pending = Promise.resolve();

    // Process room operations in arrival order
    function enqueue(operation) {
        pending = pending.then(operation).catch((error) => {
            logger.error(
                "Seat socket operation failed:",
                error.message
            );
        });
    }

    socket.on("showtime:join", (payload, callback) => {

        const reply = typeof callback === "function"
            ? callback
            : () => {};

        enqueue(async () => {

            const showtimeId = normalizeShowtimeId(payload);

            if (!showtimeId) {
                return reply({
                    success: false,
                    message: "Invalid showtime ID",
                    errors: []
                });
            }

            try {

                const result =
                    await validateShowtime(showtimeId);

                if (!result.success) {
                    return reply({
                        success: false,
                        message: result.message,
                        errors: []
                    });
                }

                if (!socket.connected) {
                    return;
                }

                const room = getShowtimeRoom(showtimeId);

                await socket.join(room);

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

                return reply({
                    success: false,
                    message: "Failed to join showtime room",
                    errors: []
                });
            }
        });
    });

    socket.on("showtime:leave", (payload, callback) => {

        const reply = typeof callback === "function"
            ? callback
            : () => {};

        enqueue(async () => {

            const showtimeId = normalizeShowtimeId(payload);

            if (!showtimeId) {
                return reply({
                    success: false,
                    message: "Invalid showtime ID",
                    errors: []
                });
            }

            try {

                await socket.leave(
                    getShowtimeRoom(showtimeId)
                );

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

                return reply({
                    success: false,
                    message: "Failed to leave showtime room",
                    errors: []
                });
            }
        });
    });
}

module.exports = {
    registerSeatSocket,
    getShowtimeRoom,
    normalizeShowtimeId
};
