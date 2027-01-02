const {
    BookingError
} = require("../services/bookingService");
const {
    emitBookingUpdate
} = require("../sockets/bookingEvents");

const createBookingController = (bookingService) => {

    const createBooking = async (req, res) => {
        try {
            const userId = req.user?._id || req.user?.id;

            if (!userId) {
                throw new BookingError(
                    "Authentication required",
                    401
                );
            }

            const booking = await bookingService.createBooking(
                userId,
                req.body
            );

            emitBookingUpdate(
                req.app?.get("io"),
                booking.showtimeId,
                "created"
            );

            return res.status(201).json({
                success: true,
                message: "Booking created successfully",
                data: booking
            });

        } catch (error) {

            if (error instanceof BookingError) {
                return res.status(error.statusCode).json({
                    success: false,
                    message: error.message,
                    errors: error.errors
                });
            }

            console.error("Booking creation failed:", error);

            return res.status(500).json({
                success: false,
                message: "Internal server error",
                errors: []
            });
        }
    };

        const getMyBookings = async (req, res) => {
        try {
            const userId = req.user?._id || req.user?.id;

            const bookings = await bookingService.getMyBookings(
                userId
            );

            return res.status(200).json({
                success: true,
                message: "Booking history retrieved successfully",
                data: bookings
            });

        } catch (error) {

            if (
                error instanceof BookingError &&
                error.statusCode < 500
            ) {
                return res.status(error.statusCode).json({
                    success: false,
                    message: error.message,
                    errors: error.errors
                });
            }

            console.error("Booking history retrieval failed:", error);

            return res.status(500).json({
                success: false,
                message: "Internal server error",
                errors: []
            });
        }
    };

    const getBookingById = async (req, res) => {
        try {
            const booking = await bookingService.getBookingById(
                req.user,
                req.params.id
            );

            return res.status(200).json({
                success: true,
                message: "Booking retrieved successfully",
                data: booking
            });

        } catch (error) {

            if (
                error instanceof BookingError &&
                error.statusCode < 500
            ) {
                return res.status(error.statusCode).json({
                    success: false,
                    message: error.message,
                    errors: error.errors
                });
            }

            console.error("Booking retrieval failed:", error);

            return res.status(500).json({
                success: false,
                message: "Internal server error",
                errors: []
            });
        }
    };

    const cancelBooking = async (req, res) => {
    try {
        const booking = await bookingService.cancelBooking(
            req.user,
            req.params.id
        );

        emitBookingUpdate(
            req.app?.get("io"),
            booking.showtimeId,
            "cancelled"
        );

        return res.status(200).json({
            success: true,
            message: "Booking cancelled successfully",
            data: booking
        });

    } catch (error) {

        if (error instanceof BookingError && error.statusCode < 500) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message,
                errors: error.errors
            });
        }

        console.error("Booking cancellation failed:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
            errors: []
        });
    }
};

    const updateBooking = async (req, res) => {
    try {
        const booking = await bookingService.updateBooking(
            req.user,
            req.params.id,
            req.body
        );

        emitBookingUpdate(
            req.app?.get("io"),
            booking.showtimeId,
            "confirmed"
        );

        return res.status(200).json({
            success: true,
            message: "Booking updated successfully",
            data: booking
        });

    } catch (error) {

        if (error instanceof BookingError && error.statusCode < 500) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message,
                errors: error.errors
            });
        }

        console.error("Booking update failed:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
            errors: []
        });
    }
};

    const processBookingPayment = async (req, res) => {
        try {
            const booking =
                await bookingService.processBookingPayment(
                    req.user,
                    req.params.id
                );

            emitBookingUpdate(
                req.app?.get("io"),
                booking.showtimeId,
                "confirmed"
            );

            return res.status(200).json({
                success: true,
                message: "Simulated payment completed successfully",
                data: booking
            });

        } catch (error) {

            if (
                error instanceof BookingError &&
                error.statusCode < 500
            ) {
                return res.status(error.statusCode).json({
                    success: false,
                    message: error.message,
                    errors: error.errors
                });
            }

            console.error(
                "Booking payment failed:",
                error
            );

            return res.status(500).json({
                success: false,
                message: "Internal server error",
                errors: []
            });
        }
    };

    const getAllBookings = async (req, res) => {

    try {

        const bookings = await bookingService.getAllBookings(
            req.user
        );

        return res.status(200).json({
            success: true,
            message: "All bookings retrieved successfully",
            data: bookings
        });

    } catch (error) {

        if (error instanceof BookingError && error.statusCode < 500) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message,
                errors: error.errors
            });
        }

        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

    const deleteBooking = async (req, res) => {

    try {

        const booking = await bookingService.deleteBooking(
            req.user,
            req.params.id
        );

        return res.status(200).json({
            success: true,
            message: "Booking deleted successfully",
            data: booking
        });

    } catch (error) {

        if (error instanceof BookingError && error.statusCode < 500) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message,
                errors: error.errors
            });
        }

        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

    const getBookingTicket = async (req, res) => {
        try {
            const ticket = await bookingService.getBookingTicket(
                req.user,
                req.params.id
            );

            return res.status(200).json({
                success: true,
                message: "Booking ticket retrieved successfully",
                data: ticket
            });

        } catch (error) {

            if (
                error instanceof BookingError &&
                error.statusCode < 500
            ) {
                return res.status(error.statusCode).json({
                    success: false,
                    message: error.message,
                    errors: error.errors
                });
            }

            console.error("Booking ticket retrieval failed:", error);

            return res.status(500).json({
                success: false,
                message: "Internal server error",
                errors: []
            });
        }
    };

    const verifyTicketForCheckIn = async (req, res) => {
        try {
            const userId = req.user?._id || req.user?.id;

            if (!userId) {
                throw new BookingError(
                    "Authentication required",
                    401
                );
            }

            if (req.user?.role !== "admin") {
                throw new BookingError(
                    "Admin access required",
                    403
                );
            }

            const result = await bookingService.verifyTicketForCheckIn({
                qrToken: req.body?.qrToken,
                bookingReference: req.body?.bookingReference
            });

            return res.status(200).json({
                success: true,
                message: result.reason,
                data: result
            });

        } catch (error) {

            if (
                error instanceof BookingError &&
                error.statusCode < 500
            ) {
                return res.status(error.statusCode).json({
                    success: false,
                    message: error.message,
                    errors: error.errors
                });
            }

            console.error("Ticket verification failed:", error);

            return res.status(500).json({
                success: false,
                message: "Internal server error",
                errors: []
            });
        }
    };

    const checkInBookingTicket = async (req, res) => {
        try {
            const adminUserId = req.user?._id || req.user?.id;

            if (!adminUserId) {
                throw new BookingError(
                    "Authentication required",
                    401
                );
            }

            if (req.user?.role !== "admin") {
                throw new BookingError(
                    "Admin access required",
                    403
                );
            }

            const result = await bookingService.checkInBookingTicket({
                qrToken: req.body?.qrToken,
                bookingReference: req.body?.bookingReference,
                adminUserId
            });

            const io = req.app?.get("io");

            if (io && typeof io.emit === "function") {
                try {
                    io.emit("booking:checkedIn", {
                        bookingId: result.ticket.bookingId,
                        bookingReference: result.ticket.bookingReference,
                        checkInStatus: result.ticket.checkInStatus,
                        checkedInAt: result.ticket.checkedInAt,
                        checkedInBy: result.ticket.checkedInBy
                    });
                } catch (socketError) {
                    console.error(
                        "Booking check-in broadcast failed:",
                        socketError.message
                    );
                }
            }

            return res.status(200).json({
                success: true,
                message: "Ticket checked in successfully",
                data: result
            });

        } catch (error) {

            if (
                error instanceof BookingError &&
                error.statusCode < 500
            ) {
                return res.status(error.statusCode).json({
                    success: false,
                    message: error.message,
                    errors: error.errors
                });
            }

            console.error("Ticket check-in failed:", error);

            return res.status(500).json({
                success: false,
                message: "Internal server error",
                errors: []
            });
        }
    };

    return {
    createBooking,
    getMyBookings,
    getBookingById,
    getBookingTicket,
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
    createBookingController
};