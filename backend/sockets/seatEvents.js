
const {
    getShowtimeRoom,
    normalizeShowtimeId
} = require("./seatSocket");

function emitSeatUpdate(
    io,
    showtimeId,
    reason,
    logger = console
) {

    try {

        const normalizedId = normalizeShowtimeId({
            showtimeId: String(showtimeId)
        });

        if (!io || !normalizedId) {
            return false;
        }

        if (!["hold", "release", "expiry"].includes(reason)) {
            return false;
        }

        io.to(getShowtimeRoom(normalizedId))
            .emit("seats:updated", {
                showtimeId: normalizedId,
                reason
            });

        return true;

    } catch (error) {

        logger.error(
            "Seat update broadcast failed:",
            error.message
        );

        return false;
    }
}

module.exports = {
    emitSeatUpdate
};
