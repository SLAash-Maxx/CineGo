import { validateCheckoutData } from "./checkoutValidation.js";

export function combineCheckoutData(showtime, seats) {
    if (!showtime || !seats) {
        throw new Error("Missing checkout details.");
    }

    if (showtime.showtimeId !== seats.showtimeId) {
        throw new Error("Checkout showtime mismatch.");
    }

    if (showtime.hall?._id !== seats.hallId) {
        throw new Error("Checkout cinema hall mismatch.");
    }

    return validateCheckoutData({
        ...showtime,
        selectedSeats: seats.selectedSeats,
        simulated: false
    });
}