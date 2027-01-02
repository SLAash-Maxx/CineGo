import {
    cancelDemoBooking
} from "../utils/bookingCancellation.js";

import {
    confirmDemoBooking,
    softDeleteDemoBooking,
    canCancelAdminBooking
} from "../utils/adminBookingValidation.js";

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

    function findBookingIndex(bookingId) {
        const index = bookings.findIndex(
            item => item._id === bookingId
        );

        if (index === -1) {
            throw new Error("Booking not found.");
        }

        return index;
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

        const index = findBookingIndex(bookingId);

        return structuredClone(bookings[index]);
    }

    async function cancelBooking(bookingId) {
        ensureEnabled();

        const index = findBookingIndex(bookingId);

        if (bookings[index].deletedAt) {
            throw new Error("This booking cannot be cancelled.");
        }

        const updatedBooking = cancelDemoBooking(
            bookings[index]
        );

        bookings[index] = updatedBooking;

        return structuredClone(updatedBooking);
    }

    async function getAdminBookings() {
        ensureEnabled();

        const records = await getMyBookings();

        return records.filter(
            booking => !booking.deletedAt
        );
    }

    async function confirmAdminBooking(bookingId) {
        ensureEnabled();

        const index = findBookingIndex(bookingId);

        const updatedBooking = confirmDemoBooking(
            bookings[index]
        );

        bookings[index] = updatedBooking;

        return structuredClone(updatedBooking);
    }

    async function cancelAdminBooking(bookingId) {
        ensureEnabled();

        const index = findBookingIndex(bookingId);

        if (!canCancelAdminBooking(bookings[index])) {
            throw new Error(
                "This booking cannot be cancelled."
            );
        }

        return cancelBooking(bookingId);
    }

    async function deleteAdminBooking(bookingId) {
        ensureEnabled();

        const index = findBookingIndex(bookingId);

        const updatedBooking = softDeleteDemoBooking(
            bookings[index]
        );

        bookings[index] = updatedBooking;

        return structuredClone(updatedBooking);
    }

    return {
        getMyBookings,
        getBookingById,
        cancelBooking,
        getAdminBookings,
        confirmAdminBooking,
        cancelAdminBooking,
        deleteAdminBooking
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

export async function getMyBookings(options = {}) {
    const mockEnabled =
        import.meta.env?.DEV === true &&
        import.meta.env?.VITE_BOOKING_MOCK === "true";

    if (!mockEnabled) {
    const { getLiveMyBookings } = await import(
        "./liveBookingHistoryService.js"
    );

    return getLiveMyBookings(options);
}

    const service = await getHistoryService();
    return service.getMyBookings();
}

export async function getBookingById(bookingId) {
    const service = await getHistoryService();

    return service.getBookingById(bookingId);
}

export async function cancelBooking(bookingId) {
    const mockEnabled =
        import.meta.env?.DEV === true &&
        import.meta.env?.VITE_BOOKING_MOCK === "true";

    if (!mockEnabled) {
        const { cancelLiveBooking } = await import(
            "./liveBookingHistoryService.js"
        );

        return cancelLiveBooking(bookingId);
    }

    const service = await getHistoryService();

    return service.cancelBooking(bookingId);
}

export async function getAdminBookings(options = {}) {
    const mockEnabled =
        import.meta.env?.DEV === true &&
        import.meta.env?.VITE_BOOKING_MOCK === "true";

    if (!mockEnabled) {
        const { getLiveAdminBookings } =
            await import("./liveBookingHistoryService.js");

        return getLiveAdminBookings(options);
    }

    const service = await getHistoryService();

    return service.getAdminBookings();
}

export async function confirmAdminBooking(bookingId) {
    const mockEnabled =
        import.meta.env?.DEV === true &&
        import.meta.env?.VITE_BOOKING_MOCK === "true";

    if (!mockEnabled) {
        const { confirmLiveAdminBooking } =
            await import("./liveBookingHistoryService.js");

        return confirmLiveAdminBooking(bookingId);
    }

    const service = await getHistoryService();
    return service.confirmAdminBooking(bookingId);
}

export async function cancelAdminBooking(bookingId) {
    const mockEnabled =
        import.meta.env?.DEV === true &&
        import.meta.env?.VITE_BOOKING_MOCK === "true";

    if (!mockEnabled) {
        const { cancelLiveAdminBooking } =
            await import("./liveBookingHistoryService.js");

        return cancelLiveAdminBooking(bookingId);
    }

    const service = await getHistoryService();
    return service.cancelAdminBooking(bookingId);
}

export async function deleteAdminBooking(bookingId) {
    const mockEnabled =
        import.meta.env?.DEV === true &&
        import.meta.env?.VITE_BOOKING_MOCK === "true";

    if (!mockEnabled) {
        const { deleteLiveAdminBooking } =
            await import("./liveBookingHistoryService.js");

        return deleteLiveAdminBooking(bookingId);
    }

    const service = await getHistoryService();
    return service.deleteAdminBooking(bookingId);
}