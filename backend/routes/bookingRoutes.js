const express = require("express");

const {
    createBookingController
} = require("../controllers/bookingController");

const createBookingRoutes = ({
    bookingService,
    authenticate
}) => {
    if (typeof authenticate !== "function") {
        throw new TypeError(
            "Authentication middleware is required"
        );
    }

    const router = express.Router();

    const controller = createBookingController(
        bookingService
    );

    router.post( "/", authenticate, controller.createBooking);

    router.get("/my", authenticate, controller.getMyBookings);

    router.get("/:id", authenticate, controller.getBookingById);

    return router;
};

module.exports = {
    createBookingRoutes
};