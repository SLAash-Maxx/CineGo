const mongoose = require("mongoose");
const {
    validateBooking
} = require("../utils/bookingValidation");
const {
    generateQrTicketToken,
    verifyQrTicketToken
} = require("../utils/qrTicketToken");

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
    findBookingTicketById,
    findBookingByReference,
    findBookingsByUser,
    cancelBookingAndReleaseSeats,
    updateBookingRecord,
    findAllBookings,
    softDeleteBookingRecord,
    checkInBookingRecord,
    isSimulatedPaymentEnabled = () =>
        process.env.ENABLE_SIMULATED_PAYMENTS === "true"
}) => {

    const extractEntityId = (value) => {
        if (!value) {
            return null;
        }
        return String(value._id || value);
    };

    const formatTicketSeats = (seatIds) => {
        if (!Array.isArray(seatIds)) {
            return [];
        }

        return seatIds.map((seat) => {
            if (
                seat &&
                typeof seat === "object" &&
                seat.row != null &&
                seat.seatNumber != null
            ) {
                return `${seat.row}${seat.seatNumber}`;
            }

            return String(seat?._id || seat);
        });
    };

    const formatTicketPayload = (booking) => {
        const bookingReference = booking.bookingReference || null;

        return {
            bookingId: String(booking._id),
            bookingReference,
            bookingStatus: booking.bookingStatus,
            paymentStatus: booking.paymentStatus,
            checkInStatus: booking.checkInStatus || "not_checked_in",
            checkedInAt: booking.checkedInAt || null,
            checkedInBy: extractEntityId(booking.checkedInBy),
            qrToken: bookingReference
                ? generateQrTicketToken(bookingReference)
                : null,
            customerName: booking.userId?.name || null,
            customerEmail: booking.userId?.email || null,
            movieTitle: booking.showtimeId?.movieId?.title || null,
            cinemaName: booking.showtimeId?.hallId?.cinemaId?.name || null,
            hallName: booking.showtimeId?.hallId?.name || null,
            startTime: booking.showtimeId?.startTime || null,
            seats: formatTicketSeats(booking.seatIds),
            totalAmount: booking.totalAmount,
            currency: "LKR"
        };
    };

    const resolveBookingReference = ({
        qrToken,
        bookingReference
    } = {}) => {
        const hasQrToken =
            qrToken !== undefined &&
            qrToken !== null &&
            !(typeof qrToken === "string" && !qrToken.trim());

        if (hasQrToken) {
            const verification = verifyQrTicketToken(qrToken);

            if (!verification.valid) {
                throw new BookingError(
                    verification.error || "Invalid or tampered QR ticket token",
                    400
                );
            }

            if (
                typeof bookingReference === "string" &&
                bookingReference.trim() &&
                bookingReference.trim() !== verification.bookingReference
            ) {
                throw new BookingError(
                    "QR token does not match booking reference",
                    400
                );
            }

            return verification.bookingReference;
        }

        if (
            typeof bookingReference === "string" &&
            bookingReference.trim()
        ) {
            return bookingReference.trim();
        }

        throw new BookingError(
            "QR token or booking reference is required",
            400
        );
    };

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

    if (booking.checkInStatus === "checked_in") {
        throw new BookingError(
            "Checked-in bookings cannot be cancelled",
            409
        );
    }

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

const updateBooking = async (user, bookingId, data) => {

    const userId = user?._id || user?.id;

    if (!mongoose.isObjectIdOrHexString(userId)) {
        throw new BookingError(
            "Authentication required",
            401
        );
    }

    if (user.role !== "admin") {
        throw new BookingError(
            "Admin access required",
            403
        );
    }

    const booking = await getBookingById(user, bookingId);

    if (booking.bookingStatus !== "pending") {
        throw new BookingError(
            "Only pending bookings can be updated",
            409
        );
    }

    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new BookingError(
            "Invalid update request",
            400
        );
    }

    const allowedFields = ["bookingStatus", "paymentStatus"];

    const fields = Object.keys(data);

    if (
        fields.length !== 2 ||
        fields.some((field) => !allowedFields.includes(field))
    ) {
        throw new BookingError(
            "Invalid booking update fields",
            400
        );
    }

    if (
        data.bookingStatus !== "confirmed" ||
        data.paymentStatus !== "paid"
    ) {
        throw new BookingError(
            "Invalid booking status transition",
            400
        );
    }

    if (booking.paymentStatus !== "pending") {
        throw new BookingError(
            "Invalid payment status transition",
            409
        );
    }

    const showtime = await findShowtime(
        String(booking.showtimeId)
    );

    if (!showtime) {
        throw new BookingError("Showtime not found", 404);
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

    return updateBookingRecord({
        bookingId: String(booking._id),
        expectedStatus: "pending",
        expectedPaymentStatus: "pending",
        bookingStatus: "confirmed",
        paymentStatus: "paid"
    });
};

    const processBookingPayment = async (user, bookingId) => {

        const userId = user?._id || user?.id;

        if (!mongoose.isObjectIdOrHexString(userId)) {
            throw new BookingError(
                "Authentication required",
                401
            );
        }

        if (!isSimulatedPaymentEnabled()) {
            throw new BookingError(
                "Simulated payments are disabled",
                403
            );
        }

        const booking = await getBookingById(
            user,
            bookingId
        );

        if (
            String(booking.userId).toLowerCase() !==
            String(userId).toLowerCase()
        ) {
            throw new BookingError(
                "Only the booking owner can make a payment",
                403
            );
        }

        if (booking.deletedAt) {
            throw new BookingError(
                "Booking not found",
                404
            );
        }

        if (
            booking.bookingStatus !== "pending" ||
            booking.paymentStatus !== "pending"
        ) {
            throw new BookingError(
                "Booking is not eligible for payment",
                409
            );
        }

        if (
            !booking.expiresAt ||
            !(new Date(booking.expiresAt).getTime() > Date.now())
        ) {
            throw new BookingError(
                "Booking has expired",
                409
            );
        }

        if (
            !Number.isFinite(booking.totalAmount) ||
            booking.totalAmount < 0
        ) {
            throw new BookingError(
                "Invalid booking amount",
                500
            );
        }

        const showtime = await findShowtime(
            String(booking.showtimeId)
        );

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

        return updateBookingRecord({
            bookingId: String(booking._id),
            expectedUserId: String(userId),
            expectedStatus: "pending",
            expectedPaymentStatus: "pending",
            bookingStatus: "confirmed",
            paymentStatus: "paid"
        });
    };

    const getAllBookings = async (user) => {

    const userId = user?._id || user?.id;

    if (!mongoose.isObjectIdOrHexString(userId)) {
        throw new BookingError(
            "Authentication required",
            401
        );
    }

    if (user.role !== "admin") {
        throw new BookingError(
            "Admin access required",
            403
        );
    }

    return findAllBookings();
};

    const deleteBooking = async (user, bookingId) => {

    const userId = user?._id || user?.id;

    if (!mongoose.isObjectIdOrHexString(userId)) {
        throw new BookingError(
            "Authentication required",
            401
        );
    }

    if (user.role !== "admin") {
        throw new BookingError(
            "Admin access required",
            403
        );
    }

    const booking = await getBookingById(user, bookingId);

    if (booking.deletedAt) {
        throw new BookingError(
            "Booking is already deleted",
            409
        );
    }

    if (booking.bookingStatus !== "cancelled") {
        throw new BookingError(
            "Only cancelled bookings can be deleted",
            409
        );
    }

    if (!["pending", "failed", "refunded"].includes(
        booking.paymentStatus
    )) {
        throw new BookingError(
            "Booking has an unresolved payment status",
            409
        );
    }

    return softDeleteBookingRecord({
        bookingId: String(booking._id),
        expectedStatus: "cancelled",
        expectedPaymentStatus: booking.paymentStatus,
        expectedDeletedAt: null,
        deletedAt: new Date()
    });
};

    const getBookingTicket = async (user, bookingId) => {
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

        const booking = findBookingTicketById
            ? await findBookingTicketById(bookingId)
            : await findBookingById(bookingId);

        if (!booking) {
            throw new BookingError(
                "Booking not found",
                404
            );
        }

        const ownerId = extractEntityId(booking.userId);
        const isOwner =
            String(ownerId).toLowerCase() ===
            String(userId).toLowerCase();
        const isAdmin = user.role === "admin";

        if (!isOwner && !isAdmin) {
            throw new BookingError(
                "Access denied",
                403
            );
        }

        return formatTicketPayload(booking);
    };

    const verifyTicketForCheckIn = async ({
        qrToken,
        bookingReference
    } = {}) => {
        const resolvedReference = resolveBookingReference({
            qrToken,
            bookingReference
        });

        const booking = await findBookingByReference(resolvedReference);

        if (!booking) {
            throw new BookingError(
                "Ticket not found",
                404
            );
        }

        const ticket = formatTicketPayload(booking);

        let valid = true;
        let canCheckIn = true;
        let reason = "Ticket is valid and ready for check-in";

        if (booking.bookingStatus === "cancelled") {
            valid = false;
            canCheckIn = false;
            reason = "Booking has been cancelled";
        } else if (booking.bookingStatus !== "confirmed") {
            valid = false;
            canCheckIn = false;
            reason = "Booking is not confirmed";
        } else if (booking.paymentStatus !== "paid") {
            valid = false;
            canCheckIn = false;
            reason = "Booking payment is not completed";
        } else if (ticket.checkInStatus === "checked_in") {
            valid = true;
            canCheckIn = false;
            reason = "Ticket has already been checked in";
        }

        return {
            valid,
            canCheckIn,
            reason,
            ticket
        };
    };

    const checkInBookingTicket = async ({
        qrToken,
        bookingReference,
        adminUserId
    } = {}) => {
        if (!mongoose.isObjectIdOrHexString(adminUserId)) {
            throw new BookingError(
                "Authentication required",
                401
            );
        }

        const resolvedReference = resolveBookingReference({
            qrToken,
            bookingReference
        });

        const booking = await findBookingByReference(resolvedReference);

        if (!booking) {
            throw new BookingError(
                "Ticket not found",
                404
            );
        }

        if (booking.bookingStatus === "cancelled") {
            throw new BookingError(
                "Cancelled bookings cannot be checked in",
                400
            );
        }

        if (
            booking.bookingStatus !== "confirmed" ||
            booking.paymentStatus !== "paid"
        ) {
            throw new BookingError(
                "Only confirmed and paid bookings can be checked in",
                400
            );
        }

        if ((booking.checkInStatus || "not_checked_in") === "checked_in") {
            throw new BookingError(
                "Ticket has already been checked in",
                409
            );
        }

        const updatedBooking = await checkInBookingRecord({
            bookingId: String(booking._id),
            adminUserId: String(adminUserId),
            checkedInAt: new Date()
        });

        if (!updatedBooking) {
            throw new BookingError(
                "Ticket has already been checked in",
                409
            );
        }

        return {
            ticket: formatTicketPayload(updatedBooking)
        };
    };

    return {
    createBooking,
    getBookingById,
    getBookingTicket,
    getMyBookings,
    cancelBooking,
    updateBooking,
    getAllBookings,
    deleteBooking,
    verifyTicketForCheckIn,
    checkInBookingTicket,
    processBookingPayment
};

};

module.exports = {
    createBookingService,
    BookingError
};