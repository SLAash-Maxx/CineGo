
import { canCancelBooking } from "./bookingCancellation.js";

export function canConfirmAdminBooking(
    booking,
    now = Date.now()
) {
    if (!booking || booking.deletedAt) {
        return false;
    }

    const startTime = Date.parse(booking.startTime);

    const validExpiry =
        booking.simulated === true ||
        (
            booking.simulated === false &&
            Number.isFinite(Date.parse(booking.expiresAt)) &&
            Date.parse(booking.expiresAt) > now
        );

    return (
        validExpiry &&
        booking.bookingStatus === "pending" &&
        booking.paymentStatus === "pending" &&
        Number.isFinite(startTime) &&
        startTime > now
    );
}

export function canCancelAdminBooking(
    booking,
    now = Date.now()
) {
    return (
        !!booking &&
        (
            booking.simulated === true ||
            booking.simulated === false
        ) &&
        !booking.deletedAt &&
        booking.checkInStatus !== "checked_in" &&
        canCancelBooking(booking, now)
    );
}

export function canDeleteAdminBooking(booking) {
    if (!booking || booking.deletedAt) {
        return false;
    }

    return (
        (
            booking.simulated === true ||
            booking.simulated === false
        ) &&
        booking.bookingStatus === "cancelled" &&
        ["pending", "failed", "refunded"].includes(
            booking.paymentStatus
        )
    );
}

export function confirmDemoBooking(
    booking,
    now = Date.now()
) {
    if (booking?.simulated !== true || !canConfirmAdminBooking(booking, now)) {
        throw new Error(
            "This booking cannot be confirmed."
        );
    }

    return {
        ...booking,
        bookingStatus: "confirmed",
        paymentStatus: "paid",
        transactionId: `DEMO-${crypto.randomUUID()}`,
        confirmedAt: new Date(now).toISOString(),
        paidAt: new Date(now).toISOString(),
        updatedAt: new Date(now).toISOString()
    };
}

export function softDeleteDemoBooking(
    booking,
    now = Date.now()
) {
    if (booking?.simulated !== true || !canDeleteAdminBooking(booking)) {
        throw new Error(
            "This booking cannot be deleted."
        );
    }

    return {
        ...booking,
        deletedAt: new Date(now).toISOString(),
        updatedAt: new Date(now).toISOString()
    };
}
