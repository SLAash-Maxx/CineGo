import { validateCheckoutData } from "../utils/checkoutValidation";
import { fetchCheckoutSeats } from "./checkoutSeatService.js";
import { validateCheckoutSelection } from "../utils/checkoutSelection.js";
import { fetchCheckoutShowtime } from "./checkoutShowtimeService.js";
import { combineCheckoutData } from "../utils/checkoutData.js";

export async function getCheckoutData(selection, options = {}) {
    if (
        selection == null &&
        import.meta.env.DEV &&
        import.meta.env.VITE_BOOKING_MOCK === "true"
    ) {
        const { mockBookingData } = await import(
            "../mocks/bookingMockData"
        );
        return validateCheckoutData({
            ...mockBookingData,
            simulated: true
        });
    }

    const validatedSelection =
        validateCheckoutSelection(selection);

    const [showtime, seats] = await Promise.all([
        fetchCheckoutShowtime(
            validatedSelection.showtimeId,
            options
        ),
        fetchCheckoutSeats(validatedSelection, options)
    ]);

    return combineCheckoutData(showtime, seats);
}