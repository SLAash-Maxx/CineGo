export function calculateBookingTotal(ticketPrice, seatCount) {
    if (!Number.isFinite(ticketPrice) || ticketPrice < 0) {
        throw new Error("Invalid ticket price.");
    }

    if (!Number.isSafeInteger(seatCount) || seatCount < 1) {
        throw new Error("Invalid number of tickets.");
    }

    const total = ticketPrice * seatCount;

    if (!Number.isFinite(total)) {
        throw new Error("Invalid total amount.");
    }

    return Number(total.toFixed(2));
}