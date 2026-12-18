const express = require("express");
const router = express.Router();
const controller = require("../controllers/showtimeController");
const {
    authenticateShowtimeRequest, requireShowtimeAdmin
} = require("../middleware/showtimeAuth");

// Specific routes must be registered before /:id.
router.get("/", (req, res, next) => {
    if (req.query.admin === "true") {
        return authenticateShowtimeRequest(req, res, () =>
            requireShowtimeAdmin(req, res, next));
    }
    next();
}, controller.listShowtimes);
router.get("/movie/:movieId", controller.listByMovie);
router.get("/hall/:hallId", controller.listByHall);
router.get("/:id", controller.getShowtime);

router.post("/", authenticateShowtimeRequest, requireShowtimeAdmin, controller.createShowtime);
router.put("/:id", authenticateShowtimeRequest, requireShowtimeAdmin, controller.updateShowtime);
router.delete("/:id", authenticateShowtimeRequest, requireShowtimeAdmin, controller.cancelShowtime);

module.exports = router;
