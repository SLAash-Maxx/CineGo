const mongoose = require("mongoose");

const OBJECT_ID_HEX_PATTERN = /^[0-9a-fA-F]{24}$/;

const isObjectId = (value) => {
    if (value instanceof mongoose.Types.ObjectId) return true;
    return typeof value === "string" && OBJECT_ID_HEX_PATTERN.test(value) && mongoose.Types.ObjectId.isValid(value);
};

function isPositiveNumber(value) {
    if (typeof value === "boolean" || value === null || value === "") return false;
    if (typeof value === "string" && value.trim() === "") return false;
    const num = Number(value);
    return Number.isFinite(num) && num > 0;
}

const VALID_STATUSES = ["scheduled", "cancelled", "completed"];
const VALID_SORT_FIELDS = {
    startTime: { startTime: 1 },
    "-startTime": { startTime: -1 },
    ticketPrice: { ticketPrice: 1, startTime: 1 },
    "-ticketPrice": { ticketPrice: -1, startTime: 1 }
};

function parseSriLankaDateRange(dateText) {
    const text = String(dateText || "");
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    if (!datePattern.test(text)) {
        return { error: "Invalid date filter." };
    }

    const [year, month, day] = text.split("-").map(Number);
    const calendarDate = new Date(Date.UTC(year, month - 1, day));

    if (
        calendarDate.getUTCFullYear() !== year ||
        calendarDate.getUTCMonth() !== month - 1 ||
        calendarDate.getUTCDate() !== day
    ) {
        return { error: "Invalid calendar date." };
    }

    // Sri Lankan local midnight (UTC+05:30).
    const start = new Date(`${text}T00:00:00+05:30`);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    return { start, end };
}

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

    if (payload.ticketPrice !== undefined && !isPositiveNumber(payload.ticketPrice)) {
        errors.push("ticketPrice must be a positive number.");
    }

    if (payload.status !== undefined &&
        !VALID_STATUSES.includes(payload.status)) {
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

function validateBulkShowtimePayload(payload) {
    const errors = [];

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        return ["A valid JSON object is required."];
    }

    const allowed = new Set(["movieId", "hallId", "startTimes", "ticketPrice"]);
    for (const key of Object.keys(payload)) {
        if (!allowed.has(key)) {
            errors.push(`${key} is not a supported bulk showtime field.`);
        }
    }

    for (const field of ["movieId", "hallId"]) {
        if (payload[field] === undefined || payload[field] === "") {
            errors.push(`${field} is required.`);
        } else if (!isObjectId(payload[field])) {
            errors.push(`${field} must be a valid ID.`);
        }
    }

    if (payload.ticketPrice === undefined || payload.ticketPrice === "") {
        errors.push("ticketPrice is required.");
    } else if (!isPositiveNumber(payload.ticketPrice)) {
        errors.push("ticketPrice must be a positive number.");
    }

    if (!Array.isArray(payload.startTimes) || payload.startTimes.length === 0) {
        errors.push("startTimes must be a non-empty array of ISO date strings.");
    } else if (payload.startTimes.length > 50) {
        errors.push("A maximum of 50 showtimes can be scheduled in a single bulk request.");
    } else {
        payload.startTimes.forEach((value, index) => {
            if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
                errors.push(`startTimes[${index}] must be a valid date.`);
            }
        });
    }

    return errors;
}

function hasOverlap(existing, proposedStart, proposedEnd) {
    return existing.some((item) =>
        new Date(item.startTime) < new Date(proposedEnd) &&
        new Date(item.endTime) > new Date(proposedStart)
    );
}

function findInternalOverlaps(slots) {
    const sorted = [...slots].sort((a, b) => a.startTime - b.startTime);
    for (let i = 1; i < sorted.length; i += 1) {
        if (sorted[i].startTime < sorted[i - 1].endTime) {
            return {
                first: sorted[i - 1],
                second: sorted[i]
            };
        }
    }
    return null;
}

module.exports = {
    VALID_STATUSES,
    VALID_SORT_FIELDS,
    parseSriLankaDateRange,
    validateShowtimePayload,
    validateBulkShowtimePayload,
    hasOverlap,
    findInternalOverlaps,
    isObjectId
};
