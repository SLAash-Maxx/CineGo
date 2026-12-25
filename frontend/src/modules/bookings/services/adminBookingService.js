import {
    getAdminBookings,
    getBookingById
} from "./bookingHistoryService.js";

export async function fetchAdminBookings() {
    return getAdminBookings();
}

export async function fetchAdminBookingById(bookingId) {
    const booking = await getBookingById(bookingId);

    if (booking.deletedAt) {
        throw new Error("Booking not found.");
    }

    return booking;
}