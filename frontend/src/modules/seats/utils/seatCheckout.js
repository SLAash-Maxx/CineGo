import { isValidObjectId } from "./seatSelection.js";

export function buildSeatCheckoutState(
    showtimeId,
    activeHold,
    now = Date.now()
) {
    if (!isValidObjectId(showtimeId)) {
        throw new Error("Invalid showtime ID.");
    }

    if (!activeHold || typeof activeHold !== "object") {
        throw new Error("An active seat hold is required.");
    }

    if (
        !isValidObjectId(activeHold.showtimeId) ||
        activeHold.showtimeId.toLowerCase() !==
            showtimeId.toLowerCase()
    ) {
        throw new Error("Seat hold belongs to another showtime.");
    }

    if (
        !Array.isArray(activeHold.seatIds) ||
        activeHold.seatIds.length === 0
    ) {
        throw new Error("No reserved seats found.");
    }

    const seatIds = Array.from(activeHold.seatIds);

    if (!seatIds.every(isValidObjectId)) {
        throw new Error("Invalid reserved seat ID.");
    }

    const normalizedIds = seatIds.map(
        (id) => id.toLowerCase()
    );

    if (
        new Set(normalizedIds).size !== normalizedIds.length
    ) {
        throw new Error("Duplicate reserved seats.");
    }

    if (activeHold.totalSeats !== normalizedIds.length) {
        throw new Error("Reserved seat count mismatch.");
    }

    const expiry = Date.parse(activeHold.expiresAt);

    if (
        typeof activeHold.expiresAt !== "string" ||
        !Number.isFinite(expiry) ||
        !Number.isFinite(now)
    ) {
        throw new Error("Invalid reservation expiry.");
    }

    if (expiry <= now) {
        throw new Error("Seat reservation has expired.");
    }

    return {
        showtimeId: showtimeId.toLowerCase(),
        seatIds: normalizedIds
    };
}
