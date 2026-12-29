const {
    getShowtimeRoom,
    normalizeShowtimeId
} = require("./seatSocket");

const {
    emitSeatUpdate
} = require("./seatEvents");

const BOOKING_EVENTS = Object.freeze({
    created: "booking:created",
    confirmed: "booking:confirmed",
    cancelled: "booking:cancelled",
    expired: "booking:expired"
});

function emitBookingUpdate(
    io,
    showtimeId,
    action,
    logger = console
) {

    try {

        const normalizedId = normalizeShowtimeId({
            showtimeId: String(showtimeId)
        });

        if (!io || !normalizedId) {
            return false;
        }

        if (!Object.hasOwn(BOOKING_EVENTS, action)) {
            return false;
        }

        const room = getShowtimeRoom(normalizedId);

        io.to(room).emit(BOOKING_EVENTS[action], {
            showtimeId: normalizedId,
            action
        });

        if (action === "cancelled") {

            return emitSeatUpdate(
                io,
                normalizedId,
                "release",
                logger
            );
        }

        if (action === "expired") {

            return emitSeatUpdate(
                io,
                normalizedId,
                "expiry",
                logger
            );
        }

        io.to(room).emit("seats:updated", {
            showtimeId: normalizedId,
            reason: `booking-${action}`
        });

        return true;

    } catch (error) {

        logger.error(
            "Booking update broadcast failed:",
            error.message
        );

        return false;
    }
}

module.exports = {
    BOOKING_EVENTS,
    emitBookingUpdate
};