import { validateCheckoutData } from "../utils/checkoutValidation";
import { fetchCheckoutSeats } from "./checkoutSeatService.js";
import { validateCheckoutSelection } from "../utils/checkoutSelection.js";
import { fetchCheckoutShowtime } from "./checkoutShowtimeService.js";
import { combineCheckoutData } from "../utils/checkoutData.js";
import api from "../../../services/api.js";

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

export async function createLiveBooking(selection, options = {}) {
    const validatedSelection =
        validateCheckoutSelection(selection);

    const response = await api.post(
        "/api/bookings",
        {
            showtimeId: validatedSelection.showtimeId,
            seatIds: validatedSelection.seatIds
        },
        {
            signal: options.signal
        }
    );

    const result = response.data;
    const booking = result?.data;

    if (
        response.status !== 201 ||
        result?.success !== true ||
        !booking ||
        typeof booking._id !== "string" ||
        !/^[a-f0-9]{24}$/i.test(booking._id) ||
        typeof booking.bookingReference !== "string" ||
        !booking.bookingReference.trim() ||
        booking.bookingStatus !== "pending" ||
        booking.paymentStatus !== "pending" ||
        !Number.isFinite(booking.totalAmount) ||
        booking.totalAmount < 0
    ) {
        throw new Error("Invalid booking creation response.");
    }

    if (
        typeof booking.showtimeId !== "string" ||
        booking.showtimeId.toLowerCase() !==
            validatedSelection.showtimeId
    ) {
        throw new Error(
            "Booking response contains a mismatched showtime."
        );
    }

    if (
        !Array.isArray(booking.seatIds) ||
        booking.seatIds.length !==
            validatedSelection.seatIds.length
    ) {
        throw new Error(
            "Booking response contains invalid seat details."
        );
    }

    const returnedSeatIds = Array.from(
        booking.seatIds,
        (seatId) =>
            typeof seatId === "string"
                ? seatId.toLowerCase()
                : null
    );

    const expectedSeatIds = new Set(
        validatedSelection.seatIds
    );

    if (
        new Set(returnedSeatIds).size !== returnedSeatIds.length ||
        returnedSeatIds.some(
            (seatId) => !expectedSeatIds.has(seatId)
        )
    ) {
        throw new Error(
            "Booking response contains mismatched seats."
        );
    }

    return booking;
}