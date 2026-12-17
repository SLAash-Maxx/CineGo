const mongoose = require("mongoose");

const validateBooking = (data = {}) => {
    const errors = [];

    if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data)
    ) {
        return {
            isValid: false,
            errors: ["Invalid booking request"]
        };
    }

    const { showtimeId, seatIds } = data;

    if (!mongoose.isObjectIdOrHexString(showtimeId)) {
        errors.push("A valid showtime ID is required");
    }

    if (!Array.isArray(seatIds) || seatIds.length === 0) {
        errors.push("At least one seat must be selected");
    } else {
        const invalidSeats = seatIds.some(
            (id) => !mongoose.isObjectIdOrHexString(id)
        );

        if (invalidSeats) {
            errors.push("Invalid seat ID");
        } else {
            const normalizedIds = seatIds.map(
                (id) => String(id).toLowerCase()
            );

            if (new Set(normalizedIds).size !== seatIds.length) {
                errors.push("Duplicate seats are not allowed");
            }
        }
    }

    return {
        isValid: errors.length === 0,
        errors
    };
};

module.exports = { validateBooking };