
const express = require("express");

const {
    getSeatsByHall,
    getSeatById,
    createSeat,
    updateSeat,
    deleteSeat,
    getSeatsByShowtime
} = require("../controllers/seatController");

const {
    holdSelectedSeats,
    releaseSelectedSeats
} = require("../controllers/seatReservationController");

const {
    requireAuth,
    requireRole
} = require("../middleware/auth");

const { getActiveSeatHold } = require("../controllers/activeSeatHold");

const router = express.Router();

// Public routes
router.get("/hall/:hallId", getSeatsByHall);

router.get(
    "/availability/:showtimeId",
    getSeatsByShowtime
);

// Protected customer reservation routes
router.get("/hold/:showtimeId", requireAuth, getActiveSeatHold);

router.post(
    "/hold",
    requireAuth,
    holdSelectedSeats
);

router.post(
    "/release",
    requireAuth,
    releaseSelectedSeats
);

// Admin-only routes
router.get(
    "/:id",
    requireAuth,
    requireRole("admin"),
    getSeatById
);

router.post(
    "/",
    requireAuth,
    requireRole("admin"),
    createSeat
);

router.put(
    "/:id",
    requireAuth,
    requireRole("admin"),
    updateSeat
);

router.delete(
    "/:id",
    requireAuth,
    requireRole("admin"),
    deleteSeat
);

module.exports = router;
