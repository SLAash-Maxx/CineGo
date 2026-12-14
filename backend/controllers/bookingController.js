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

    return {
        createBooking
    };
};

module.exports = {
    createBookingController
};