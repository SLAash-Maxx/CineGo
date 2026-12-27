const mongoose = require("mongoose");

const isObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

function validateShowtimePayload(payload, { partial = false } = {}) {
    const errors = [];
    const required = ["movieId", "hallId", "startTime", "endTime", "ticketPrice"];

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        return ["A valid JSON object is required."];
    }

    if (!partial) {
        for (const field of required) {
            if (payload[field] === undefined || payload[field] === "") {
                errors.push(`${field} is required.`);
            }
        }
    }

    for (const field of ["movieId", "hallId"]) {
        if (payload[field] !== undefined && !isObjectId(payload[field])) {
            errors.push(`${field} must be a valid ID.`);
        }
    }

    for (const field of ["startTime", "endTime"]) {
        if (payload[field] !== undefined && Number.isNaN(Date.parse(payload[field]))) {
            errors.push(`${field} must be a valid date.`);
        }
    }

    if (payload.startTime !== undefined && payload.endTime !== undefined &&
        !Number.isNaN(Date.parse(payload.startTime)) &&
        !Number.isNaN(Date.parse(payload.endTime)) &&
        new Date(payload.endTime) <= new Date(payload.startTime)) {
        errors.push("endTime must be later than startTime.");
    }

    if (payload.ticketPrice !== undefined &&
        (!Number.isFinite(Number(payload.ticketPrice)) || Number(payload.ticketPrice) <= 0)) {
        errors.push("ticketPrice must be a positive number.");
    }

    if (payload.status !== undefined &&
        !["scheduled", "cancelled", "completed"].includes(payload.status)) {
        errors.push("status must be scheduled, cancelled or completed.");
    }

    const allowed = new Set([
        "movieId", "hallId", "startTime", "endTime", "ticketPrice", "status"
    ]);
    for (const key of Object.keys(payload)) {
        if (!allowed.has(key)) errors.push(`${key} is not an editable showtime field.`);
    }

    return errors;
}

function hasOverlap(existing, proposedStart, proposedEnd) {
    return existing.some((item) =>
        new Date(item.startTime) < new Date(proposedEnd) &&
        new Date(item.endTime) > new Date(proposedStart)
    );
}

module.exports = { validateShowtimePayload, hasOverlap, isObjectId };
