export function validateSeatDraft(draft, existingSeats = []) {

    const errors = {};

    const row = String(draft.row ?? "")
        .trim()
        .toUpperCase();

    const seatNumber = Number(draft.seatNumber);

    if (!row) {
        errors.row = "Row is required.";
    }

    if (
        !Number.isSafeInteger(seatNumber) ||
        seatNumber < 1
    ) {
        errors.seatNumber =
            "Enter a positive whole seat number.";
    }

    if (
        !["standard", "premium"].includes(draft.seatType)
    ) {
        errors.seatType = "Invalid seat type.";
    }

    if (
        !["active", "unavailable"].includes(draft.status)
    ) {
        errors.status = "Invalid seat status.";
    }

    const duplicate = existingSeats.some((seat) =>
        (draft._id == null || seat._id !== draft._id) &&
        seat.row.trim().toUpperCase() === row &&
        Number(seat.seatNumber) === seatNumber
    );

    if (duplicate) {
        errors.seatNumber =
            `Seat ${row}${seatNumber} already exists.`;
    }

    return {
        valid: Object.keys(errors).length === 0,
        errors
    };
}