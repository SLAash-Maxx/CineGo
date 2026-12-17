const mongoose = require("mongoose");
const Movie = require("../models/Movie");

const ALLOWED_STATUSES = ["coming_soon", "now_showing", "inactive"];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getMovies = async (req, res) => {
    try {
        const { search, genre, status, includeInactive } = req.query;
        const filter = {};

        if (status) {
            if (!ALLOWED_STATUSES.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid movie status filter",
                    errors: ["Status must be coming_soon, now_showing, or inactive"]
                });
            }
            filter.status = status;
        } else if (includeInactive !== "true") {
            filter.status = { $ne: "inactive" };
        }

        if (genre && genre.trim()) {
            filter.genre = { $regex: new RegExp(`^${escapeRegex(genre.trim())}$`, "i") };
        }

        if (search && search.trim()) {
            const searchRegex = new RegExp(escapeRegex(search.trim()), "i");
            filter.$or = [
                { title: searchRegex },
                { description: searchRegex },
                { language: searchRegex }
            ];
        }

        const movies = await Movie.find(filter).sort({ releaseDate: -1, createdAt: -1 });

        return res.status(200).json({
            success: true,
            message: "Movies fetched successfully",
            data: movies
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch movies",
            errors: []
        });
    }
};

const getMovieById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid movie ID",
                errors: ["Movie ID must be a valid ObjectId"]
            });
        }

        const movie = await Movie.findById(id);

        if (!movie) {
            return res.status(404).json({
                success: false,
                message: "Movie not found",
                errors: []
            });
        }

        return res.status(200).json({
            success: true,
            message: "Movie fetched successfully",
            data: movie
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch movie",
            errors: []
        });
    }
};

module.exports = {
    getMovies,
    getMovieById
};