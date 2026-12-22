export const MAX_LAYOUT_ROWS = 26;
export const MAX_SEATS_PER_ROW = 50;
export const MAX_LAYOUT_SEATS = 500;

export function generateSeatLayout({
    hallId,
    rows,
    seatsPerRow,
    startingSeatNumber = 1
}) {
    if (typeof hallId !== "string" || !hallId.trim()) {
        throw new Error("Please select a hall.");
    }

    const rowCount = Number(rows);
    const columnCount = Number(seatsPerRow);
    const startNumber = Number(startingSeatNumber);

    if (
        !Number.isSafeInteger(rowCount) ||
        rowCount < 1 ||
        rowCount > MAX_LAYOUT_ROWS
    ) {
        throw new Error("Number of rows must be between 1 and 26.");
    }

    if (
        !Number.isSafeInteger(columnCount) ||
        columnCount < 1 ||
        columnCount > MAX_SEATS_PER_ROW
    ) {
        throw new Error("Seats per row must be between 1 and 50.");
    }

    if (
        !Number.isSafeInteger(startNumber) ||
        startNumber < 1
    ) {
        throw new Error("Starting seat number must be a positive integer.");
    }

    if (rowCount * columnCount > MAX_LAYOUT_SEATS) {
        throw new Error("A draft layout cannot exceed 500 seats.");
    }

    if (
        !Number.isSafeInteger(
            startNumber + (columnCount - 1)
        )
    ) {
        throw new Error("Seat number exceeds the supported range.");
    }

    const seats = [];

    for (let rowIndex = 0; rowIndex < rowCount; rowIndex++) {
        const row = String.fromCharCode(65 + rowIndex);

        for (
            let columnIndex = 0;
            columnIndex < columnCount;
            columnIndex++
        ) {
            const seatNumber = startNumber + columnIndex;

            seats.push({
                _id: `draft-${hallId}-${row}-${seatNumber}`,
                hallId,
                row,
                seatNumber,
                seatType: "standard",
                status: "active"
            });
        }
    }

    return seats;
}