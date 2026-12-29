const mongoose = require("mongoose");

function validateSeatHoldInput(body) {
    const { showtimeId, seatIds } = body || {};

    // Validate showtime ID
    if (
        typeof showtimeId !== "string" ||
        !mongoose.isObjectIdOrHexString(showtimeId)
    ) {
        return {
            success: false,
            statusCode: 400,
            message: "Invalid showtime ID"
        };
    }

    // Validate seat selection
    if (!Array.isArray(seatIds) || seatIds.length === 0) {
        return {
            success: false,
            statusCode: 400,
            message: "Select at least one seat"
        };
    }

    // Validate individual seat IDs
    const validSeatIds = seatIds.every(
        (id) =>
            typeof id === "string" &&
            mongoose.isObjectIdOrHexString(id)
    );

    if (!validSeatIds) {
        return {
            success: false,
            statusCode: 400,
            message: "Invalid seat ID"
        };
    }

    // Normalize seat IDs
    const normalizedSeatIds = seatIds.map(
        (id) => id.toLowerCase()
    );

    // Prevent duplicate seat selection
    const uniqueSeatIds = new Set(normalizedSeatIds);

    if (uniqueSeatIds.size !== normalizedSeatIds.length) {
        return {
            success: false,
            statusCode: 400,
            message: "Duplicate seat selection is not allowed"
        };
    }

    return {
        success: true,
        data: {
            showtimeId: showtimeId.toLowerCase(),
            seatIds: normalizedSeatIds
        }
    };
}

module.exports = { validateSeatHoldInput };