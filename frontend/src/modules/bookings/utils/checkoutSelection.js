
import {
    isValidObjectId
} from "../../seats/utils/seatSelection.js";

export function validateCheckoutSelection(selection) {
    if (!selection || typeof selection !== "object") {
        throw new Error("Please select a showtime and seats.");
    }

    const { showtimeId, seatIds } = selection;

    if (!isValidObjectId(showtimeId)) {
        throw new Error("Invalid showtime ID.");
    }

    if (!Array.isArray(seatIds) || seatIds.length === 0) {
        throw new Error("Please select at least one seat.");
    }

    if (!Array.from(seatIds).every(isValidObjectId)) {
        throw new Error("Invalid seat ID.");
    }

    const normalizedSeatIds = seatIds.map(
        id => id.toLowerCase()
    );

    if (
        new Set(normalizedSeatIds).size !==
        normalizedSeatIds.length
    ) {
        throw new Error("Duplicate selected seats.");
    }

    return {
        showtimeId: showtimeId.toLowerCase(),
        seatIds: normalizedSeatIds
    };
}
