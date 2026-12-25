export function calculateBookingStatistics(bookings = []) {
    if (!Array.isArray(bookings)) {
        throw new Error("Invalid booking collection.");
    }

    const activeBookings = bookings.filter(
        booking => !booking.deletedAt
    );

    const confirmed = activeBookings.filter(
        booking => booking.bookingStatus === "confirmed"
    );

    const pending = activeBookings.filter(
        booking => booking.bookingStatus === "pending"
    );

    const cancelled = activeBookings.filter(
        booking => booking.bookingStatus === "cancelled"
    );

    const revenue = confirmed
        .filter(
            booking => booking.paymentStatus === "paid"
        )
        .reduce(
            (total, booking) => total + booking.totalAmount,
            0
        );

    return {
        totalBookings: activeBookings.length,
        confirmedBookings: confirmed.length,
        pendingBookings: pending.length,
        cancelledBookings: cancelled.length,
        totalRevenue: Math.round(revenue * 100) / 100
    };
}