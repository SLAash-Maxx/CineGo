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

    return {
    createBooking,
    getMyBookings,
    getBookingById,
    cancelBooking,
    updateBooking,
    getAllBookings,
    deleteBooking
};

};

module.exports = {
    createBookingController
};