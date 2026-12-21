import { validateCheckoutData } from "./checkoutValidation.js";
import { calculateBookingTotal } from "./bookingPricing.js";

export function createBookingConfirmation(booking, payment) {
    validateCheckoutData(booking);

    if (
        !payment ||
        payment.success !== true ||
        payment.simulated !== true ||
        payment.paymentStatus !== "paid"
    ) {
        throw new Error("A successful simulated payment is required.");
    }

    const totalAmount = calculateBookingTotal(
        booking.ticketPrice,
        booking.selectedSeats.length
    );

    if (
        payment.amount !== totalAmount ||
        payment.currency !== "LKR"
    ) {
        throw new Error("Payment amount does not match booking total.");
    }

    if (
        typeof payment.transactionId !== "string" ||
        !payment.transactionId.startsWith("DEMO-")
    ) {
        throw new Error("Invalid payment transaction.");
    }

    if (!Number.isFinite(Date.parse(payment.paidAt))) {
        throw new Error("Invalid payment timestamp.");
    }

    return {
        bookingReference: `CG-DEMO-${crypto.randomUUID().toUpperCase()}`,
        simulated: true,
        bookingStatus: "confirmed",
        paymentStatus: "paid",
        transactionId: payment.transactionId,
        confirmedAt: payment.paidAt,

        showtimeId: booking.showtimeId,
        movie: booking.movie,
        cinema: booking.cinema,
        hall: booking.hall,
        startTime: booking.startTime,

        selectedSeats: booking.selectedSeats,
        seatCount: booking.selectedSeats.length,
        ticketPrice: booking.ticketPrice,
        totalAmount,
        currency: "LKR"
    };
}