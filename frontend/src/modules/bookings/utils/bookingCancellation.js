export function canCancelBooking(
    booking,
    now = Date.now()
) {
    if (booking?.checkInStatus === "checked_in") {
        return false;
    }
    if (!booking) {
        return false;
    }

    const allowedStatuses = [
        "pending",
        "confirmed"
    ];

    if (!allowedStatuses.includes(booking.bookingStatus)) {
        return false;
    }

    const showtime = Date.parse(booking.startTime);

    if (!Number.isFinite(showtime)) {
        return false;
    }

    return showtime > now;
}

export function cancelDemoBooking(
    booking,
    now = Date.now()
) {
    if (booking?.simulated !== true) {
        throw new Error(
            "Only demo bookings can be cancelled locally."
        );
    }

    if (!canCancelBooking(booking, now)) {
        throw new Error(
            "This booking cannot be cancelled."
        );
    }

    return {
        ...booking,

        bookingStatus: "cancelled",

        paymentStatus:
            booking.paymentStatus === "paid"
                ? "refunded"
                : booking.paymentStatus,

        cancelledAt: new Date(now).toISOString()
    };
}