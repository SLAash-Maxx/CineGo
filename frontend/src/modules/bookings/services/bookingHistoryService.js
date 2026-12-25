import {
    cancelDemoBooking
} from "../utils/bookingCancellation.js";

export function createBookingHistoryService({
    enabled = false,
    initialBookings = []
} = {}) {

    let bookings = structuredClone(initialBookings);

    function ensureEnabled() {
        if (!enabled) {
            throw new Error(
                "Booking history API integration is pending."
            );
        }
    }

    async function getMyBookings() {
        ensureEnabled();

        const sortedBookings = [...bookings].sort(
            (a, b) =>
                Date.parse(b.createdAt) -
                Date.parse(a.createdAt)
        );

        return structuredClone(sortedBookings);
    }

    async function getBookingById(bookingId) {
        ensureEnabled();

        const booking = bookings.find(
            item => item._id === bookingId
        );

        if (!booking) {
            throw new Error("Booking not found.");
        }

        return structuredClone(booking);
    }

    async function cancelBooking(bookingId) {
        ensureEnabled();

        const index = bookings.findIndex(
            item => item._id === bookingId
        );

        if (index === -1) {
            throw new Error("Booking not found.");
        }

        const updatedBooking = cancelDemoBooking(
            bookings[index]
        );

        bookings[index] = updatedBooking;

        return structuredClone(updatedBooking);
    }

    return {
        getMyBookings,
        getBookingById,
        cancelBooking
    };
}

let historyServicePromise;

async function getHistoryService() {
    if (!historyServicePromise) {
        historyServicePromise = (async () => {

            const enabled =
                import.meta.env?.DEV === true &&
                import.meta.env?.VITE_BOOKING_MOCK === "true";

            if (!enabled) {
                return createBookingHistoryService();
            }

            const { mockBookingHistory } = await import(
                "../mocks/bookingHistoryMockData.js"
            );

            return createBookingHistoryService({
                enabled: true,
                initialBookings: mockBookingHistory
            });

        })();
    }

    return historyServicePromise;
}

export async function getMyBookings() {
    const service = await getHistoryService();

    return service.getMyBookings();
}

export async function getBookingById(bookingId) {
    const service = await getHistoryService();

    return service.getBookingById(bookingId);
}

export async function cancelBooking(bookingId) {
    const service = await getHistoryService();

    return service.cancelBooking(bookingId);
}

export async function getAdminBookings() {
    const service = await getHistoryService();

    const bookings = await service.getMyBookings();

    return bookings.filter(
        booking => !booking.deletedAt
    );
}