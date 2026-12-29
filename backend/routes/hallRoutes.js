const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const {
    getHalls,
    getHallsByCinema,
    getHallById,
    createHall,
    updateHall,
    deactivateHall
} = require("../controllers/hallController");

const router = express.Router();

// Public read endpoints (register specific routes before dynamic /:id)
router.get("/", getHalls);
router.get("/cinema/:cinemaId", getHallsByCinema);
router.get("/:id", getHallById);

// Admin write endpoints
router.post("/", requireAuth, requireRole("admin"), createHall);
router.put("/:id", requireAuth, requireRole("admin"), updateHall);
router.delete("/:id", requireAuth, requireRole("admin"), deactivateHall);

module.exports = router;
