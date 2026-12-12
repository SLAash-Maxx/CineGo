const express = require("express");
const { getSeatsByHall } = require("../controllers/seatController");

const router = express.Router();

router.get("/hall/:hallId", getSeatsByHall);

module.exports = router;