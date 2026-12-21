import { calculateBookingTotal } from "./bookingPricing.js";

export function validateCheckoutData(data) {
    if (!data || typeof data !== "object") {
        throw new Error("Booking details are missing.");
    }

    if (!data.showtimeId) {
        throw new Error("Showtime is missing.");
    }

    if (!data.movie?.title) {
        throw new Error("Movie details are missing.");
    }

    if (!data.cinema?.name || !data.hall?.name) {
        throw new Error("Cinema or hall details are missing.");
    }

    if (
        !data.startTime ||
        !Number.isFinite(Date.parse(data.startTime))
    ) {
        throw new Error("Invalid showtime date.");
    }

    if (
        !Array.isArray(data.selectedSeats) ||
        data.selectedSeats.length === 0
    ) {
        throw new Error("No seats selected.");
    }

    const seatIds = new Set();

    for (const seat of data.selectedSeats) {
        if (
            !seat?._id ||
            !seat.row ||
            !Number.isSafeInteger(seat.seatNumber) ||
            seat.seatNumber < 1
        ) {
            throw new Error("Invalid seat details.");
        }

        if (seatIds.has(seat._id)) {
            throw new Error("Duplicate seats selected.");
        }

        seatIds.add(seat._id);
    }

    calculateBookingTotal(
        data.ticketPrice,
        data.selectedSeats.length
    );

    return data;
}