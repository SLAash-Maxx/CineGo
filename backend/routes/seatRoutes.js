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

const router = express.Router();

// Temporary protection until admin authentication is integrated
const requireAdmin = (req, res) => {
    return res.status(503).json({
        success: false,
        message: "Admin authentication is not configured",
        errors: []
    });
};

// Temporary protection until customer authentication is integrated
const requireCustomerAuth = (req, res) => {
    return res.status(503).json({
        success: false,
        message: "Customer authentication is not configured",
        errors: []
    });
};

// Public routes
router.get("/hall/:hallId", getSeatsByHall);

router.get(
    "/availability/:showtimeId",
    getSeatsByShowtime
);

// Protected reservation routes
router.post(
    "/hold",
    requireCustomerAuth,
    holdSelectedSeats
);

router.post(
    "/release",
    requireCustomerAuth,
    releaseSelectedSeats
);

// Admin routes
router.get("/:id", requireAdmin, getSeatById);
router.post("/", requireAdmin, createSeat);
router.put("/:id", requireAdmin, updateSeat);
router.delete("/:id", requireAdmin, deleteSeat);

module.exports = router;