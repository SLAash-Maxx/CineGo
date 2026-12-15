const {
    BookingError
} = require("../services/bookingService");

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

    return {
    createBooking,
    getMyBookings,
    getBookingById
    };
};

module.exports = {
    createBookingController
};