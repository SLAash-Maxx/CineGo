
export function filterBookings(
    bookings = [],
    {
        search = "",
        bookingStatus = "all",
        paymentStatus = "all"
    } = {}
) {
    if (!Array.isArray(bookings)) {
        throw new Error("Invalid booking collection.");
    }

    const query = search.trim().toLowerCase();

    return bookings.filter(booking => {
        if (booking.deletedAt) {
            return false;
        }

        const searchableValues = [
            booking.bookingReference,
            booking.movie?.title,
            booking.cinema?.name,
            booking.hall?.name,
            booking.transactionId
        ];

        const matchesSearch =
            query === "" ||
            searchableValues.some(value =>
                String(value ?? "")
                    .toLowerCase()
                    .includes(query)
            );

        const matchesBookingStatus =
            bookingStatus === "all" ||
            booking.bookingStatus === bookingStatus;

        const matchesPaymentStatus =
            paymentStatus === "all" ||
            booking.paymentStatus === paymentStatus;

        return (
            matchesSearch &&
            matchesBookingStatus &&
            matchesPaymentStatus
        );
    });
}
