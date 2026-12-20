
export function calculateSeatTotal(
    ticketPrice,
    seatCount
) {
    if (
        !Number.isFinite(ticketPrice) ||
        ticketPrice < 0
    ) {
        throw new Error("Invalid ticket price.");
    }

    if (
        !Number.isSafeInteger(seatCount) ||
        seatCount < 0
    ) {
        throw new Error("Invalid number of tickets.");
    }

    const total = ticketPrice * seatCount;

    if (!Number.isFinite(total)) {
        throw new Error("Invalid total amount.");
    }

    return Number(total.toFixed(2));
}

export function formatSeatCurrency(amount) {
    if (
        !Number.isFinite(amount) ||
        amount < 0
    ) {
        throw new Error("Invalid currency amount.");
    }

    return new Intl.NumberFormat("en-LK", {
        style: "currency",
        currency: "LKR"
    }).format(amount);
}

export function getSeatPriceSummary(
    ticketPrice,
    selectedSeats
) {
    if (!Array.isArray(selectedSeats)) {
        throw new Error("Invalid seat selection.");
    }

    const seatCount = selectedSeats.length;

    const totalAmount = calculateSeatTotal(
        ticketPrice,
        seatCount
    );

    return {
        ticketPrice,
        seatCount,
        totalAmount,
        currency: "LKR"
    };
}
