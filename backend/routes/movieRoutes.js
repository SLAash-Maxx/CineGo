const express = require("express");
const {
    getMovies,
    getMovieById,
    createMovie
} = require("../controllers/movieController");
const { requireMovieAdmin } = require("../middleware/movieAuthMiddleware");

const router = express.Router();

router.get("/", getMovies);
router.get("/:id", getMovieById);
router.post("/", requireMovieAdmin, createMovie);

module.exports = router;