const express = require("express");

const {
    createBookingController
} = require("../controllers/bookingController");

const createBookingRoutes = ({
    bookingService,
    authenticate,
    requireAdmin
}) => {

    if (typeof authenticate !== "function") {
        throw new TypeError(
            "Authentication middleware is required"
        );
    }

    const adminGuard =
        typeof requireAdmin === "function"
            ? requireAdmin
            : (req, res, next) => {
                if (req.user?.role !== "admin") {
                    return res.status(403).json({
                        success: false,
                        message: "Admin access required",
                        errors: []
                    });
                }

                return next();
            };

    const router = express.Router();

    const controller = createBookingController(
        bookingService
    );

    router.post("/", authenticate, controller.createBooking);

    router.get("/", authenticate, controller.getAllBookings);

    router.get("/my", authenticate, controller.getMyBookings);

    router.post(
        "/ticket/verify",
        authenticate,
        adminGuard,
        controller.verifyTicketForCheckIn
    );

    router.patch(
        "/ticket/check-in",
        authenticate,
        adminGuard,
        controller.checkInBookingTicket
    );

    router.get("/:id/ticket", authenticate, controller.getBookingTicket);

    router.get("/:id", authenticate, controller.getBookingById);

    router.patch("/:id/cancel", authenticate, controller.cancelBooking);

    router.post("/:id/payment",authenticate,controller.processBookingPayment);

    router.put("/:id", authenticate, controller.updateBooking);

    router.delete("/:id", authenticate, controller.deleteBooking);

    return router;
};

module.exports = {
    createBookingRoutes
};