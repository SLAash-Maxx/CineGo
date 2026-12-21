
export function isValidObjectId(value) {
    return (
        typeof value === "string" &&
        /^[a-fA-F0-9]{24}$/.test(value)
    );
}

function normalizeSeatIds(seatIds) {
    return seatIds
        .filter(isValidObjectId)
        .map((id) => id.toLowerCase());
}

export function isSeatSelectable(seat) {
    return (
        seat !== null &&
        typeof seat === "object" &&
        isValidObjectId(seat._id) &&
        seat.status === "active" &&
        seat.availability === "available"
    );
}

export function toggleSeatSelection(
    selectedSeatIds,
    seat
) {
    const currentIds = [
        ...new Set(normalizeSeatIds(selectedSeatIds))
    ];

    if (!isValidObjectId(seat?._id)) {
        return currentIds;
    }

    const seatId = seat._id.toLowerCase();

    if (currentIds.includes(seatId)) {
        return currentIds.filter(
            (id) => id !== seatId
        );
    }

    if (!isSeatSelectable(seat)) {
        return currentIds;
    }

    return [...currentIds, seatId];
}

export function reconcileSeatSelection(
    selectedSeatIds,
    seats
) {
    const availableSeatIds = new Set(
        seats
            .filter(isSeatSelectable)
            .map((seat) => seat._id.toLowerCase())
    );

    return [
        ...new Set(normalizeSeatIds(selectedSeatIds))
    ].filter(
        (id) => availableSeatIds.has(id)
    );
}

export function getSelectedSeats(
    selectedSeatIds,
    seats
) {
    const selectedIds = new Set(
        normalizeSeatIds(selectedSeatIds)
    );

    return seats.filter(
        (seat) =>
            isValidObjectId(seat?._id) &&
            selectedIds.has(seat._id.toLowerCase())
    );
}

export function getSeatLabel(seat) {
    return `${seat.row}${seat.seatNumber}`;
}

export function validateSeatSelection(
    showtimeId,
    selectedSeatIds,
    seats
) {
    if (!isValidObjectId(showtimeId)) {
        return {
            valid: false,
            message: "Invalid showtime ID"
        };
    }

    if (
        !Array.isArray(selectedSeatIds) ||
        selectedSeatIds.length === 0
    ) {
        return {
            valid: false,
            message: "Select at least one seat"
        };
    }

    if (!selectedSeatIds.every(isValidObjectId)) {
        return {
            valid: false,
            message: "Invalid seat ID"
        };
    }

    const normalizedIds =
        normalizeSeatIds(selectedSeatIds);

    if (
        new Set(normalizedIds).size !==
        normalizedIds.length
    ) {
        return {
            valid: false,
            message: "Duplicate seat selection is not allowed"
        };
    }

    const validSelection = reconcileSeatSelection(
        normalizedIds,
        seats
    );

    if (
        validSelection.length !==
        normalizedIds.length
    ) {
        return {
            valid: false,
            message: "One or more selected seats are unavailable"
        };
    }

    return {
        valid: true,
        message: "Seat selection is valid"
    };
}
