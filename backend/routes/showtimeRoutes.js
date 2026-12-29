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

router.get("/stats", authenticateShowtimeRequest, requireShowtimeAdmin, controller.getShowtimeStats);
router.get("/movie/:movieId", controller.listByMovie);
router.get("/hall/:hallId", controller.listByHall);
router.get("/:id", controller.getShowtime);

router.post("/", authenticateShowtimeRequest, requireShowtimeAdmin, controller.createShowtime);
router.post("/bulk", authenticateShowtimeRequest, requireShowtimeAdmin, controller.bulkCreateShowtimes);
router.post("/sync-completed", authenticateShowtimeRequest, requireShowtimeAdmin, controller.syncCompletedShowtimes);
router.patch("/:id/complete", authenticateShowtimeRequest, requireShowtimeAdmin, controller.completeShowtime);
router.put("/:id", authenticateShowtimeRequest, requireShowtimeAdmin, controller.updateShowtime);
router.delete("/:id", authenticateShowtimeRequest, requireShowtimeAdmin, controller.cancelShowtime);

module.exports = router;
