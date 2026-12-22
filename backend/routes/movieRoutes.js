const express = require("express");
const {
    getMovies,
    getMovieById,
    createMovie,
    updateMovie,
    deleteMovie
} = require("../controllers/movieController");
const { requireMovieAdmin } = require("../middleware/movieAuthMiddleware");

const router = express.Router();

router.get("/", getMovies);
router.get("/:id", getMovieById);
router.post("/", requireMovieAdmin, createMovie);
router.put("/:id", requireMovieAdmin, updateMovie);
router.delete("/:id", requireMovieAdmin, deleteMovie);

module.exports = router;