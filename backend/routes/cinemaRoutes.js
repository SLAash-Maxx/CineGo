const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const {
    getCinemas,
    getCinemaById,
    createCinema,
    updateCinema,
    deactivateCinema
} = require("../controllers/cinemaController");

const router = express.Router();

// Public read endpoints
router.get("/", getCinemas);
router.get("/:id", getCinemaById);

// Admin write endpoints
router.post("/", requireAuth, requireRole("admin"), createCinema);
router.put("/:id", requireAuth, requireRole("admin"), updateCinema);
router.delete("/:id", requireAuth, requireRole("admin"), deactivateCinema);

module.exports = router;
