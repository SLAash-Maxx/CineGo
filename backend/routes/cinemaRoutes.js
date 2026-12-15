const express = require("express");
const {
    getCinemas,
    getCinemaById,
    createCinema
} = require("../controllers/cinemaController");

const router = express.Router();

// Public read endpoints
router.get("/", getCinemas);
router.get("/:id", getCinemaById);

// Admin write endpoints (attach Member 1 auth & admin middleware once merged)
router.post("/", createCinema);

module.exports = router;
