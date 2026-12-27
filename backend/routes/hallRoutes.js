const express = require("express");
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

// Admin write endpoints (attach Member 1 auth & admin middleware once merged)
router.post("/", createHall);
router.put("/:id", updateHall);
router.delete("/:id", deactivateHall);

module.exports = router;
