const express = require("express");

const {
    getSeatsByHall,
    getSeatById,
    createSeat,
    updateSeat,
    deleteSeat,
    getSeatsByShowtime
} = require("../controllers/seatController");

const router = express.Router();

// Temporary protection until admin authentication is integrated
const requireAdmin = (req, res) => {
    return res.status(503).json({
        success: false,
        message: "Admin authentication is not configured",
        errors: []
    });
};

// Public routes
router.get("/hall/:hallId", getSeatsByHall);

router.get(
    "/availability/:showtimeId",
    getSeatsByShowtime
);

// Admin routes
router.get("/:id", requireAdmin, getSeatById);
router.post("/", requireAdmin, createSeat);
router.put("/:id", requireAdmin, updateSeat);
router.delete("/:id", requireAdmin, deleteSeat);

module.exports = router;