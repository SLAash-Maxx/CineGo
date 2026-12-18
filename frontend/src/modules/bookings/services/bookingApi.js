export async function getCheckoutData(selection) {
    if (
        import.meta.env.DEV &&
        import.meta.env.VITE_BOOKING_MOCK === "true"
    ) {
        const { mockBookingData } = await import(
            "../mocks/bookingMockData"
        );

        return mockBookingData;
    }

    if (!selection?.showtimeId || !selection?.seatIds?.length) {
        throw new Error("Please select a showtime and seats.");
    }

    throw new Error("Checkout API integration is pending.");
}