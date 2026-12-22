export function groupSeatsByRow(seats = []) {

    const rows = new Map();

    for (const seat of seats) {

        if (!rows.has(seat.row)) {
            rows.set(seat.row, []);
        }

        rows.get(seat.row).push(seat);
    }

    return [...rows.entries()]
        .sort(([first], [second]) =>
            first.localeCompare(
                second,
                "en",
                { numeric: true }
            )
        )
        .map(([row, rowSeats]) => ({
            row,
            seats: [...rowSeats].sort(
                (first, second) =>
                    first.seatNumber - second.seatNumber
            )
        }));
}

export function getSeatVisualState(seat) {

    if (seat?.status !== "active") {
        return "unavailable";
    }

    if (seat.seatType === "premium") {
        return "premium";
    }

    if (seat.seatType === "standard") {
        return "standard";
    }

    return "unavailable";
}