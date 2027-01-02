export function getRemainingBookingSeconds(
    booking,
    now = Date.now()
) {
    if (
        !booking ||
        booking.simulated !== false ||
        booking.bookingStatus !== "pending" ||
        booking.paymentStatus !== "pending" ||
        booking.deletedAt
    ) {
        return 0;
    }

    const expiresAt = Date.parse(booking.expiresAt);
    const startTime = Date.parse(booking.startTime);

    if (
        !Number.isFinite(expiresAt) ||
        !Number.isFinite(startTime) ||
        !Number.isFinite(now)
    ) {
        return 0;
    }

    const deadline = Math.min(expiresAt, startTime);

    return Math.max(
        0,
        Math.ceil((deadline - now) / 1000)
    );
}

export function formatBookingCountdown(seconds) {
    const safeSeconds = Number.isFinite(seconds)
        ? Math.max(0, Math.floor(seconds))
        : 0;

    const minutes = Math.floor(safeSeconds / 60);
    const remainingSeconds = safeSeconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
        remainingSeconds
    ).padStart(2, "0")}`;
}

export function canResumeBookingPayment(
    booking,
    now = Date.now()
) {
    return getRemainingBookingSeconds(booking, now) > 0;
}