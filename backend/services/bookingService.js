const mongoose = require("mongoose");
const {
    validateBooking
} = require("../utils/bookingValidation");

class BookingError extends Error {
    constructor(message, statusCode = 400, errors = []) {
        super(message);

        this.name = "BookingError";
        this.statusCode = statusCode;
        this.errors = errors;
    }
}

const createBookingService = ({
    findShowtime,
    findSeats,
    reserveAndCreateBooking,
    findBookingById,
    findBookingsByUser,
    cancelBookingAndReleaseSeats
}) => {

    const createBooking = async (userId, data) => {
        if (!mongoose.isObjectIdOrHexString(userId)) {
            throw new BookingError(
                "Authentication required",
                401
            );
        }

        const validation = validateBooking(data);

        if (!validation.isValid) {
            throw new BookingError(
                "Invalid booking request",
                400,
                validation.errors
            );
        }

        const showtimeId = String(data.showtimeId).toLowerCase();

        const seatIds = data.seatIds.map(
            (id) => String(id).toLowerCase()
        );

        const showtime = await findShowtime(showtimeId);

        if (!showtime) {
            throw new BookingError(
                "Showtime not found",
                404
            );
        }

        if (
            showtime.status !== "scheduled" ||
            !(new Date(showtime.startTime).getTime() > Date.now())
        ) {
            throw new BookingError(
                "Showtime is not available",
                409
            );
        }

        const seats = await findSeats(seatIds);

        const seatsById = new Map(
            seats.map((seat) => [String(seat._id), seat])
        );

        const validSeats = seatIds.every((id) => {
            const seat = seatsById.get(id);

            return (
                seat &&
                String(seat.hallId) === String(showtime.hallId) &&
                seat.status === "active"
            );
        });

        if (!validSeats) {
            throw new BookingError(
                "One or more selected seats are unavailable",
                409
            );
        }

        const ticketPrice = showtime.ticketPrice;

        if (
            !Number.isFinite(ticketPrice) ||
            ticketPrice < 0
        ) {
            throw new BookingError(
                "Invalid ticket price",
                500
            );
        }

        const totalAmount = Math.round(
            ticketPrice * seatIds.length * 100
        ) / 100;

        if (!Number.isFinite(totalAmount)) {
            throw new BookingError(
                "Invalid booking amount",
                500
            );
        }

        return reserveAndCreateBooking({
            userId,
            showtimeId,
            seatIds,
            totalAmount,
            paymentStatus: "pending",
            bookingStatus: "pending"
        });
    };


    const getBookingById = async (user, bookingId) => {

    const userId = user?._id || user?.id;

    if (!mongoose.isObjectIdOrHexString(userId)) {
        throw new BookingError(
            "Authentication required",
            401
        );
    }

    if (!mongoose.isObjectIdOrHexString(bookingId)) {
        throw new BookingError(
            "Invalid booking ID",
            400
        );
    }

    const booking = await findBookingById(bookingId);

    if (!booking) {
        throw new BookingError(
            "Booking not found",
            404
        );
    }

    const isOwner =
        String(booking.userId).toLowerCase() ===
        String(userId).toLowerCase();

    const isAdmin = user.role === "admin";

    if (!isOwner && !isAdmin) {
        throw new BookingError(
            "Access denied",
            403
        );
    }

    return booking;
    
    };

    const getMyBookings = async (userId) => {

        if (!mongoose.isObjectIdOrHexString(userId)) {
            throw new BookingError(
                "Authentication required",
                401
            );
        }

        return findBookingsByUser(userId);
    };

    const cancelBooking = async (user, bookingId) => {

    const booking = await getBookingById(user, bookingId);

    if (booking.bookingStatus === "cancelled") {
        throw new BookingError(
            "Booking is already cancelled",
            409
        );
    }

    if (!["pending", "confirmed"].includes(booking.bookingStatus)) {
        throw new BookingError(
            "Booking cannot be cancelled",
            409
        );
    }

    const showtime = await findShowtime(
        String(booking.showtimeId)
    );

    if (!showtime) {
        throw new BookingError("Showtime not found", 404);
    }

    if (!(new Date(showtime.startTime).getTime() > Date.now())) {
        throw new BookingError(
            "Cancellation is not allowed after the showtime starts",
            409
        );
    }

    return cancelBookingAndReleaseSeats({
        bookingId: String(booking._id),
        expectedStatus: booking.bookingStatus,
        bookingStatus: "cancelled",
        paymentStatus:
            booking.paymentStatus === "paid"
                ? "refunded"
                : booking.paymentStatus
    });
};

    return {
        createBooking,
        getBookingById,
        getMyBookings,
        cancelBooking
    };

};

module.exports = {
    createBookingService,
    BookingError
};