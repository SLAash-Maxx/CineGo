import {
    getAdminBookings,
    getBookingById,
    confirmAdminBooking,
    cancelAdminBooking,
    deleteAdminBooking
} from "./bookingHistoryService.js";

export async function fetchAdminBookings(options = {}) {
    return getAdminBookings(options);
}

export async function fetchAdminBookingById(bookingId) {
    const booking = await getBookingById(bookingId);

    if (booking.deletedAt) {
        throw new Error("Booking not found.");
    }

    return booking;
}
export async function confirmBooking(bookingId) {
    return confirmAdminBooking(bookingId);
}

export async function cancelBooking(bookingId) {
    return cancelAdminBooking(bookingId);
}

export async function deleteBooking(bookingId) {
    return deleteAdminBooking(bookingId);
}