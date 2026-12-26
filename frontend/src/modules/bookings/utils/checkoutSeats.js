
import {
    isValidObjectId,
    getSelectedSeats
} from "../../seats/utils/seatSelection.js";

import {
    validateCheckoutSelection
} from "./checkoutSelection.js";

export function resolveCheckoutSeats(selection, response) {
    const { showtimeId, seatIds } =
        validateCheckoutSelection(selection);

    if (
        response?.success !== true ||
        !Array.isArray(response.data)
    ) {
        throw new Error("Invalid seat availability response.");
    }

    if (
        !isValidObjectId(response.showtimeId) ||
        response.showtimeId.toLowerCase() !== showtimeId
    ) {
        throw new Error("Seat availability showtime mismatch.");
    }

    if (!isValidObjectId(response.hallId)) {
        throw new Error("Invalid cinema hall.");
    }

    const selectedSeats = getSelectedSeats(
        seatIds,
        response.data
    );

    const matchedIds = new Set(
        selectedSeats.map(seat => seat._id.toLowerCase())
    );

    if (
        selectedSeats.length !== seatIds.length ||
        matchedIds.size !== seatIds.length
    ) {
        throw new Error("One or more selected seats were not found.");
    }

    for (const seat of selectedSeats) {
        if (
            seat.status !== "active" ||
            seat.availability !== "held"
        ) {
            throw new Error(
                "Seat reservation is no longer available. Please select your seats again."
            );
        }

        if (
            typeof seat.row !== "string" ||
            !seat.row.trim() ||
            !Number.isSafeInteger(seat.seatNumber) ||
            seat.seatNumber < 1
        ) {
            throw new Error("Invalid selected seat details.");
        }
    }

    return {
        showtimeId,
        hallId: response.hallId.toLowerCase(),
        selectedSeats: selectedSeats.map(seat => ({
            _id: seat._id.toLowerCase(),
            row: seat.row,
            seatNumber: seat.seatNumber,
            seatType: seat.seatType
        }))
    };
}
