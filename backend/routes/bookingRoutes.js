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

    router.post("/", authenticate, controller.createBooking);

    router.get("/", authenticate, controller.getAllBookings);

    router.get("/my", authenticate, controller.getMyBookings);

    router.get("/:id", authenticate, controller.getBookingById);

    router.patch("/:id/cancel", authenticate, controller.cancelBooking);

    router.put("/:id", authenticate, controller.updateBooking);

    router.delete("/:id", authenticate, controller.deleteBooking);

    return router;
};

module.exports = {
    createBookingRoutes
};